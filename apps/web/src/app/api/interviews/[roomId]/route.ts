import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { synthesizeScorecardSummary } from "@/lib/ai-copilot";
import { computeIntegrityScore } from "@/lib/integrity";
import { dispatchOrgWebhooks } from "@/lib/webhooks";

export async function GET(
  _req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await context.params;
  const session = await getSession();

  const room = await prisma.interviewRoom.findUnique({
    where: { id: roomId },
    include: {
      org: { select: { name: true, slug: true } },
      application: {
        include: {
          candidate: true,
          scorecards: {
            orderBy: { createdAt: "desc" },
            include: { reviewer: { select: { name: true } } },
          },
        },
      },
      integrityEvents: { orderBy: { occurredAt: "desc" }, take: 30 },
    },
  });

  if (!room) {
    return NextResponse.json({ error: "Interview room not found." }, { status: 404 });
  }

  const isInterviewer = Boolean(session && session.orgId === room.orgId);
  const integrity = computeIntegrityScore(room.integrityEvents);

  const questions = await prisma.question.findMany({
    where: { orgId: room.orgId, type: { in: ["CODE", "SQL"] } },
    select: {
      id: true,
      type: true,
      title: true,
      difficulty: true,
      promptMd: true,
      starterCodeJson: true,
    },
  });

  return NextResponse.json({
    room: {
      ...room,
      participants: JSON.parse(room.participantsJson || "[]"),
      whiteboard: JSON.parse(room.whiteboardJson || "[]"),
      // Never expose private interviewer scorecards to candidates
      application: room.application
        ? {
            ...room.application,
            scorecards: isInterviewer ? room.application.scorecards : [],
          }
        : null,
    },
    isInterviewer,
    viewerName: session?.name || room.application?.candidate.name || "Candidate",
    integrity,
    questions,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await context.params;
  const body = (await req.json()) as {
    sharedCode?: string;
    activeMode?: string;
    activeLanguage?: string;
    whiteboard?: unknown[];
    participants?: unknown[];
    status?: string;
  };

  const room = await prisma.interviewRoom.findUnique({ where: { id: roomId } });
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const updated = await prisma.interviewRoom.update({
    where: { id: room.id },
    data: {
      ...(typeof body.sharedCode === "string" ? { sharedCode: body.sharedCode } : {}),
      ...(body.activeMode ? { activeMode: body.activeMode } : {}),
      ...(body.activeLanguage ? { activeLanguage: body.activeLanguage } : {}),
      ...(body.whiteboard ? { whiteboardJson: JSON.stringify(body.whiteboard) } : {}),
      ...(body.participants
        ? { participantsJson: JSON.stringify(body.participants) }
        : {}),
      ...(body.status
        ? {
            status: body.status,
            ...(body.status === "COMPLETED" ? { endedAt: new Date() } : {}),
          }
        : {}),
    },
  });

  if (body.status === "COMPLETED") {
    dispatchOrgWebhooks(room.orgId, "interview.completed", {
      roomId: room.id,
      title: room.title,
      type: room.type,
    }).catch(() => {});
  }

  return NextResponse.json({ room: updated });
}

/**
 * Saves an Interviewer Scorecard + synthesizes an AI summary.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Interviewer login required." }, { status: 401 });
  }
  const { roomId } = await context.params;
  const room = await prisma.interviewRoom.findFirst({
    where: { id: roomId, orgId: session.orgId },
    include: {
      application: { include: { candidate: true } },
    },
  });
  if (!room || !room.application) {
    return NextResponse.json(
      { error: "Room or linked candidate application not found." },
      { status: 404 }
    );
  }

  const body = (await req.json()) as {
    ratings: Record<string, number>;
    notes: string;
    recommendation: string;
    advanceStage?: string;
  };

  const aiSummary = synthesizeScorecardSummary({
    candidateName: room.application.candidate.name,
    oaScore: room.application.oaScore,
    sqlScore: room.application.sqlScore,
    integrityScore: room.application.integrityScore,
    ratings: body.ratings || {},
    notes: body.notes || "",
    recommendation: body.recommendation || "HIRE",
  });

  const scorecard = await prisma.scorecard.create({
    data: {
      orgId: session.orgId,
      applicationId: room.application.id,
      roomId: room.id,
      reviewerId: session.userId,
      ratingsJson: JSON.stringify(body.ratings || {}),
      notes: body.notes || "",
      aiSummary,
      recommendation: body.recommendation || "HIRE",
    },
  });

  if (body.advanceStage) {
    await prisma.application.update({
      where: { id: room.application.id },
      data: { currentStage: body.advanceStage },
    });
  }

  return NextResponse.json({ scorecard }, { status: 201 });
}
