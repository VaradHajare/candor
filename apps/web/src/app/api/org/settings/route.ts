import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, hashPassword, requireSession } from "@/lib/auth";
import { PLANS } from "@/lib/billing";
import { recordAuditLog } from "@/lib/webhooks";

export async function GET() {
  try {
    const session = await requireSession();
    const [org, members, webhooks, auditLogs] = await Promise.all([
      prisma.organization.findUnique({ where: { id: session.orgId } }),
      prisma.membership.findMany({
        where: { orgId: session.orgId },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
      prisma.webhookEndpoint.findMany({
        where: { orgId: session.orgId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditLog.findMany({
        where: { orgId: session.orgId },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

    return NextResponse.json({ org, members, webhooks, auditLogs, plans: PLANS });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN"]);
    const body = (await req.json()) as {
      action:
        | "CHANGE_PLAN"
        | "ADD_WEBHOOK"
        | "DELETE_WEBHOOK"
        | "INVITE_MEMBER"
        | "REMOVE_MEMBER"
        | "UPDATE_GOVERNANCE";
      planTier?: string;
      url?: string;
      events?: string[];
      webhookId?: string;
      membershipId?: string;
      memberName?: string;
      memberEmail?: string;
      memberRole?: string;
      ssoEnabled?: boolean;
      ssoProvider?: string;
      ssoIssuerUrl?: string;
      retentionDays?: number;
    };

    if (body.action === "CHANGE_PLAN" && body.planTier) {
      const plan = PLANS.find((p) => p.id === body.planTier);
      if (!plan) {
        return NextResponse.json({ error: "Invalid plan tier" }, { status: 400 });
      }
      const org = await prisma.organization.update({
        where: { id: session.orgId },
        data: {
          planTier: plan.id,
          candidateCredits: plan.monthlyCredits,
        },
      });
      await recordAuditLog({
        orgId: session.orgId,
        actorId: session.userId,
        actorEmail: session.email,
        action: "billing.plan_changed",
        targetType: "Organization",
        targetId: org.id,
        metadata: { planTier: plan.id },
      });
      return NextResponse.json({ org });
    }

    if (body.action === "ADD_WEBHOOK" && body.url) {
      const secret = `whsec_${crypto.randomBytes(16).toString("hex")}`;
      const webhook = await prisma.webhookEndpoint.create({
        data: {
          orgId: session.orgId,
          url: body.url.trim(),
          secret,
          eventsJson: JSON.stringify(
            body.events || [
              "application.created",
              "assessment.submitted",
              "interview.completed",
            ]
          ),
        },
      });
      await recordAuditLog({
        orgId: session.orgId,
        actorId: session.userId,
        actorEmail: session.email,
        action: "webhook.created",
        targetType: "WebhookEndpoint",
        targetId: webhook.id,
        metadata: { url: webhook.url },
      });
      return NextResponse.json({ webhook }, { status: 201 });
    }

    if (body.action === "DELETE_WEBHOOK" && body.webhookId) {
      await prisma.webhookEndpoint.deleteMany({
        where: { id: body.webhookId, orgId: session.orgId },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "INVITE_MEMBER" && body.memberEmail) {
      const email = body.memberEmail.trim().toLowerCase();
      let user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await prisma.user.create({
          data: {
            email,
            name: body.memberName?.trim() || email.split("@")[0],
            passwordHash: hashPassword("candor123"),
          },
        });
      }
      const membership = await prisma.membership.upsert({
        where: { orgId_userId: { orgId: session.orgId, userId: user.id } },
        update: { role: body.memberRole || "INTERVIEWER" },
        create: {
          orgId: session.orgId,
          userId: user.id,
          role: body.memberRole || "INTERVIEWER",
        },
      });
      await recordAuditLog({
        orgId: session.orgId,
        actorId: session.userId,
        actorEmail: session.email,
        action: "team.member_added",
        targetType: "Membership",
        targetId: membership.id,
        metadata: { email, role: membership.role },
      });
      return NextResponse.json({ membership }, { status: 201 });
    }

    if (body.action === "REMOVE_MEMBER" && body.membershipId) {
      const target = await prisma.membership.findFirst({
        where: { id: body.membershipId, orgId: session.orgId },
      });
      if (!target || target.role === "OWNER") {
        return NextResponse.json(
          { error: "Cannot remove workspace owner." },
          { status: 400 }
        );
      }
      await prisma.membership.delete({ where: { id: target.id } });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "UPDATE_GOVERNANCE") {
      const org = await prisma.organization.update({
        where: { id: session.orgId },
        data: {
          ssoEnabled: Boolean(body.ssoEnabled),
          ssoProvider: body.ssoProvider || null,
          ssoIssuerUrl: body.ssoIssuerUrl || null,
          retentionDays: body.retentionDays ?? 180,
        },
      });
      await recordAuditLog({
        orgId: session.orgId,
        actorId: session.userId,
        actorEmail: session.email,
        action: "governance.updated",
        targetType: "Organization",
        targetId: org.id,
        metadata: { ssoEnabled: org.ssoEnabled, retentionDays: org.retentionDays },
      });
      return NextResponse.json({ org });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Settings update failed" }, { status: 500 });
  }
}
