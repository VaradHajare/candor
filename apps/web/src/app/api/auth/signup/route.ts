import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { recordAuditLog } from "@/lib/webhooks";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`signup:${getClientIp(req)}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many signup requests. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      orgName?: string;
      planTier?: string;
    };

    const name = (body.name || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const orgName = (body.orgName || "").trim();
    const planTier = ["STARTER", "GROWTH", "ENTERPRISE"].includes(
      body.planTier || ""
    )
      ? body.planTier!
      : "GROWTH";

    if (!name || !email || password.length < 6 || !orgName) {
      return NextResponse.json(
        {
          error:
            "Name, valid email, organization name, and a password (6+ chars) are required.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const baseSlug = orgName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40);
    const slug = `${baseSlug || "org"}-${Math.random().toString(36).slice(2, 6)}`;

    const credits =
      planTier === "ENTERPRISE" ? 2500 : planTier === "GROWTH" ? 250 : 50;

    const org = await prisma.organization.create({
      data: {
        name: orgName,
        slug,
        planTier,
        candidateCredits: credits,
      },
    });

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        memberships: {
          create: {
            orgId: org.id,
            role: "OWNER",
          },
        },
      },
    });

    // Create a starter Campus Drive so the workspace is immediately usable
    await prisma.jobOpening.create({
      data: {
        orgId: org.id,
        slug: "swe-hiring-drive",
        title: "Software & Data Engineer Drive",
        department: "Engineering",
        location: "Remote / Hybrid",
        publicApplyEnabled: true,
      },
    });

    await setSessionCookie({
      userId: user.id,
      orgId: org.id,
      role: "OWNER",
      email: user.email,
      name: user.name,
    });

    await recordAuditLog({
      orgId: org.id,
      actorId: user.id,
      actorEmail: user.email,
      action: "org.created",
      targetType: "Organization",
      targetId: org.id,
      metadata: { planTier },
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: "OWNER",
          orgName: org.name,
          orgSlug: org.slug,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Signup failed" },
      { status: 500 }
    );
  }
}
