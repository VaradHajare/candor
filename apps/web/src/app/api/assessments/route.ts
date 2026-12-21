import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, generateInviteToken, requireSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/webhooks";

export async function GET() {
  try {
    const session = await requireSession();
    const assessments = await prisma.assessment.findMany({
      where: { orgId: session.orgId },
      orderBy: { createdAt: "desc" },
      include: {
        questions: {
          orderBy: { orderIndex: "asc" },
          include: {
            question: {
              select: { id: true, title: true, type: true, difficulty: true, points: true },
            },
          },
        },
        attempts: {
          orderBy: { createdAt: "desc" },
          take: 10,
          include: {
            candidate: { select: { name: true, email: true } },
          },
        },
        _count: { select: { attempts: true } },
      },
    });
    return NextResponse.json({ assessments });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load assessments" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER"]);
    const body = (await req.json()) as {
      action?: "CREATE" | "INVITE";
      title?: string;
      description?: string;
      durationSec?: number;
      passingPct?: number;
      strictLockdown?: boolean;
      questionIds?: string[];
      assessmentId?: string;
      candidateName?: string;
      candidateEmail?: string;
    };

    if (body.action === "INVITE") {
      if (!body.assessmentId || !body.candidateEmail) {
        return NextResponse.json(
          { error: "Assessment and candidate email are required." },
          { status: 400 }
        );
      }
      const assessment = await prisma.assessment.findFirst({
        where: { id: body.assessmentId, orgId: session.orgId },
      });
      if (!assessment) {
        return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
      }

      const email = body.candidateEmail.trim().toLowerCase();
      const cand = await prisma.candidate.upsert({
        where: { orgId_email: { orgId: session.orgId, email } },
        update: {},
        create: {
          orgId: session.orgId,
          email,
          name: body.candidateName?.trim() || email.split("@")[0],
          source: "MANUAL",
        },
      });

      const token = generateInviteToken();
      const attempt = await prisma.assessmentAttempt.create({
        data: {
          orgId: session.orgId,
          assessmentId: assessment.id,
          candidateId: cand.id,
          inviteToken: token,
          status: "INVITED",
        },
      });

      await prisma.organization.update({
        where: { id: session.orgId },
        data: { creditsUsed: { increment: 1 } },
      });

      return NextResponse.json(
        { attempt, inviteUrl: `/oa/${token}` },
        { status: 201 }
      );
    }

    if (!body.title?.trim() || !body.questionIds?.length) {
      return NextResponse.json(
        { error: "Assessment title and at least one question are required." },
        { status: 400 }
      );
    }

    const assessment = await prisma.assessment.create({
      data: {
        orgId: session.orgId,
        title: body.title.trim(),
        description: body.description?.trim() || "",
        durationSec: body.durationSec ?? 3600,
        passingPct: body.passingPct ?? 65,
        strictLockdown: Boolean(body.strictLockdown),
        questions: {
          create: body.questionIds.map((qId, idx) => ({
            questionId: qId,
            orderIndex: idx,
          })),
        },
      },
      include: {
        questions: { include: { question: true } },
      },
    });

    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "assessment.created",
      targetType: "Assessment",
      targetId: assessment.id,
      metadata: { title: assessment.title, questionCount: body.questionIds.length },
    });

    return NextResponse.json({ assessment }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Assessment action failed" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    const existing = await prisma.assessment.findFirst({
      where: { id, orgId: session.orgId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
    }
    await prisma.assessment.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete assessment" }, { status: 500 });
  }
}
