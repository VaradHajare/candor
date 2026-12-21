import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, requireSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/webhooks";

export async function GET() {
  try {
    const session = await requireSession();
    const rooms = await prisma.interviewRoom.findMany({
      where: { orgId: session.orgId },
      orderBy: { createdAt: "desc" },
      include: {
        application: {
          include: {
            candidate: {
              select: { id: true, name: true, email: true, college: true, cgpa: true },
            },
          },
        },
        job: { select: { title: true } },
        _count: { select: { integrityEvents: true, scorecards: true } },
      },
    });
    return NextResponse.json({ rooms });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load interviews" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER", "INTERVIEWER"]);
    const body = (await req.json()) as {
      type: "TECH" | "GD" | "HR" | "SYSTEM_DESIGN";
      title: string;
      topic?: string;
      applicationId?: string;
      jobId?: string;
      activeLanguage?: string;
      participants?: Array<{ id: string; name: string; college?: string }>;
    };

    if (!body.title?.trim()) {
      return NextResponse.json({ error: "Room title is required." }, { status: 400 });
    }

    const starterCode =
      body.activeLanguage === "sql"
        ? "SELECT department, employee_name, salary\nFROM employees\nORDER BY salary DESC\nLIMIT 5;"
        : `def solve(nums):\n    # Write your solution here\n    return sorted(nums)\n\nprint(solve([3, 1, 2]))\n`;

    const room = await prisma.interviewRoom.create({
      data: {
        orgId: session.orgId,
        applicationId: body.applicationId || null,
        jobId: body.jobId || null,
        type: body.type || "TECH",
        title: body.title.trim(),
        topic: body.topic?.trim() || null,
        activeMode: body.activeLanguage === "sql" ? "SQL" : "CODE",
        activeLanguage: body.activeLanguage || "python",
        sharedCode: starterCode,
        participantsJson: JSON.stringify(
          (body.participants || []).map((p) => ({
            ...p,
            speakingSec: 0,
            score: 4.0,
          }))
        ),
        status: "LIVE",
        startedAt: new Date(),
      },
    });

    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "interview.created",
      targetType: "InterviewRoom",
      targetId: room.id,
      metadata: { type: room.type, title: room.title },
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create room" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    const existing = await prisma.interviewRoom.findFirst({
      where: { id, orgId: session.orgId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    await prisma.interviewRoom.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete room" }, { status: 500 });
  }
}
