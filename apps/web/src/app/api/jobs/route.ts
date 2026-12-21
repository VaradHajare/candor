import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, requireSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/webhooks";

export async function GET() {
  try {
    const session = await requireSession();
    const jobs = await prisma.jobOpening.findMany({
      where: { orgId: session.orgId },
      orderBy: { createdAt: "desc" },
      include: {
        assessment: { select: { id: true, title: true, durationSec: true } },
        _count: { select: { applications: true, interviewRooms: true } },
      },
    });
    const org = await prisma.organization.findUnique({
      where: { id: session.orgId },
      select: { slug: true, name: true },
    });
    return NextResponse.json({ org, jobs });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch drives" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER"]);
    const body = (await req.json()) as {
      title: string;
      department?: string;
      location?: string;
      description?: string;
      assessmentId?: string | null;
      minCgpa?: number;
      maxBacklogs?: number;
      allowedGradYears?: number[];
    };

    if (!body.title?.trim()) {
      return NextResponse.json({ error: "Drive title is required." }, { status: 400 });
    }

    const baseSlug = body.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40);
    const slug = `${baseSlug || "drive"}-${Math.random().toString(36).slice(2, 6)}`;

    const job = await prisma.jobOpening.create({
      data: {
        orgId: session.orgId,
        slug,
        title: body.title.trim(),
        department: body.department?.trim() || "Engineering",
        location: body.location?.trim() || "Remote / Hybrid",
        description: body.description?.trim() || "",
        assessmentId: body.assessmentId || null,
        eligibilityRulesJson: JSON.stringify({
          minCgpa: body.minCgpa ?? 7.0,
          maxBacklogs: body.maxBacklogs ?? 0,
          allowedGradYears: body.allowedGradYears ?? [2026, 2027],
          requireResume: true,
        }),
      },
    });

    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "drive.created",
      targetType: "JobOpening",
      targetId: job.id,
      metadata: { title: job.title },
    });

    return NextResponse.json({ job }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create drive" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER"]);
    const body = (await req.json()) as { id: string; status?: string; publicApplyEnabled?: boolean };
    const existing = await prisma.jobOpening.findFirst({
      where: { id: body.id, orgId: session.orgId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Drive not found" }, { status: 404 });
    }
    const job = await prisma.jobOpening.update({
      where: { id: existing.id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(typeof body.publicApplyEnabled === "boolean"
          ? { publicApplyEnabled: body.publicApplyEnabled }
          : {}),
      },
    });
    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "drive.updated",
      targetType: "JobOpening",
      targetId: job.id,
      metadata: { status: job.status },
    });
    return NextResponse.json({ job });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update drive" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    const existing = await prisma.jobOpening.findFirst({
      where: { id, orgId: session.orgId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Drive not found" }, { status: 404 });
    }
    await prisma.jobOpening.delete({ where: { id: existing.id } });
    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "drive.deleted",
      targetType: "JobOpening",
      targetId: existing.id,
      metadata: { title: existing.title },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete drive" }, { status: 500 });
  }
}
