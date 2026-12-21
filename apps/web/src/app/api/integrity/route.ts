import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { classifyEventSeverity, computeIntegrityScore } from "@/lib/integrity";

/**
 * Ingests behavioral integrity telemetry from OA or Live Interview sessions
 * (supports both standard fetch JSON and navigator.sendBeacon).
 */
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    const body = JSON.parse(raw) as {
      attemptToken?: string;
      roomId?: string;
      events: Array<{
        type: string;
        summary: string;
        charCount?: number;
        payload?: Record<string, unknown>;
      }>;
    };

    if (!body.events || body.events.length === 0) {
      return NextResponse.json({ ok: true });
    }

    let orgId = "";
    let attemptId: string | null = null;
    let applicationId: string | null = null;
    let roomId: string | null = null;

    if (body.attemptToken) {
      const attempt = await prisma.assessmentAttempt.findUnique({
        where: { inviteToken: body.attemptToken },
      });
      if (!attempt) {
        return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
      }
      orgId = attempt.orgId;
      attemptId = attempt.id;
      applicationId = attempt.applicationId;
    } else if (body.roomId) {
      const room = await prisma.interviewRoom.findUnique({
        where: { id: body.roomId },
      });
      if (!room) {
        return NextResponse.json({ error: "Room not found" }, { status: 404 });
      }
      orgId = room.orgId;
      roomId = room.id;
      applicationId = room.applicationId;
    } else {
      return NextResponse.json(
        { error: "attemptToken or roomId required" },
        { status: 400 }
      );
    }

    await prisma.integrityEvent.createMany({
      data: body.events.map((ev) => ({
        orgId,
        attemptId,
        roomId,
        type: ev.type,
        severity: classifyEventSeverity(ev.type, ev.charCount),
        summary: ev.summary.slice(0, 300),
        payloadJson: JSON.stringify(ev.payload || {}),
      })),
    });

    if (attemptId) {
      const allEvents = await prisma.integrityEvent.findMany({
        where: { attemptId },
      });
      const computed = computeIntegrityScore(allEvents);
      await prisma.assessmentAttempt.update({
        where: { id: attemptId },
        data: {
          integrityScore: computed.score,
          integrityFlagsCount: computed.flagsCount,
        },
      });
      if (applicationId) {
        await prisma.application.update({
          where: { id: applicationId },
          data: { integrityScore: computed.score },
        });
      }
      return NextResponse.json({ ok: true, integrity: computed });
    }

    const roomEvents = await prisma.integrityEvent.findMany({
      where: { roomId: roomId! },
    });
    const computed = computeIntegrityScore(roomEvents);
    return NextResponse.json({ ok: true, integrity: computed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Telemetry error" },
      { status: 400 }
    );
  }
}
