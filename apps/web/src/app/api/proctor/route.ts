import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, requireSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/webhooks";

/**
 * Phase 3 High-Concurrency Proctor Command Center API
 */
export async function GET() {
  try {
    const session = await requireSession();
    const attempts = await prisma.assessmentAttempt.findMany({
      where: { orgId: session.orgId },
      orderBy: { createdAt: "desc" },
      include: {
        candidate: {
          select: { name: true, email: true, college: true, cgpa: true },
        },
        assessment: { select: { title: true, durationSec: true, strictLockdown: true } },
        integrityEvents: { orderBy: { occurredAt: "desc" }, take: 5 },
      },
    });

    const recentEvents = await prisma.integrityEvent.findMany({
      where: { orgId: session.orgId },
      orderBy: { occurredAt: "desc" },
      take: 25,
      include: {
        attempt: { include: { candidate: { select: { name: true } } } },
        room: { select: { title: true } },
      },
    });

    return NextResponse.json({ attempts, recentEvents });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Proctor feed failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER", "INTERVIEWER"]);
    const body = (await req.json()) as {
      action: "EXTEND_TIMER" | "SEND_NOTICE" | "FORCE_SUBMIT";
      attemptId: string;
      extraMinutes?: number;
      notice?: string;
    };

    const attempt = await prisma.assessmentAttempt.findFirst({
      where: { id: body.attemptId, orgId: session.orgId },
    });
    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (body.action === "EXTEND_TIMER") {
      const mins = Math.min(Math.max(body.extraMinutes ?? 10, 1), 60);
      const base = attempt.expiresAt ? attempt.expiresAt.getTime() : Date.now();
      const updated = await prisma.assessmentAttempt.update({
        where: { id: attempt.id },
        data: { expiresAt: new Date(base + mins * 60_000) },
      });
      await recordAuditLog({
        orgId: session.orgId,
        actorId: session.userId,
        actorEmail: session.email,
        action: "proctor.timer_extended",
        targetType: "AssessmentAttempt",
        targetId: attempt.id,
        metadata: { extraMinutes: mins },
      });
      return NextResponse.json({ attempt: updated });
    }

    if (body.action === "SEND_NOTICE") {
      const updated = await prisma.assessmentAttempt.update({
        where: { id: attempt.id },
        data: { proctorNotice: (body.notice || "").slice(0, 400) },
      });
      return NextResponse.json({ attempt: updated });
    }

    if (body.action === "FORCE_SUBMIT") {
      const updated = await prisma.assessmentAttempt.update({
        where: { id: attempt.id },
        data: { status: "SUBMITTED", submittedAt: new Date() },
      });
      return NextResponse.json({ attempt: updated });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Proctor action failed" }, { status: 500 });
  }
}
