import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, requireSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/webhooks";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER", "INTERVIEWER"]);
    const { id } = await context.params;
    const body = (await req.json()) as {
      currentStage?: string;
      status?: string;
      eligibilityStatus?: string;
    };

    const existing = await prisma.application.findFirst({
      where: { id, orgId: session.orgId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const updated = await prisma.application.update({
      where: { id: existing.id },
      data: {
        ...(body.currentStage ? { currentStage: body.currentStage } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.eligibilityStatus
          ? { eligibilityStatus: body.eligibilityStatus }
          : {}),
      },
    });

    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "application.stage_updated",
      targetType: "Application",
      targetId: updated.id,
      metadata: {
        fromStage: existing.currentStage,
        toStage: updated.currentStage,
      },
    });

    return NextResponse.json({ application: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER"]);
    const { id } = await context.params;
    const existing = await prisma.application.findFirst({
      where: { id, orgId: session.orgId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }
    await prisma.application.delete({ where: { id: existing.id } });
    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "application.deleted",
      targetType: "Application",
      targetId: existing.id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
