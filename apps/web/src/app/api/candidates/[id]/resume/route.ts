import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, requireSession } from "@/lib/auth";
import { readTenantResume } from "@/lib/storage";

/**
 * Tenant-scoped authenticated resume viewer/downloader.
 * Prevents cross-tenant PII leaks—resumes are never exposed on public URLs.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;

    const candidate = await prisma.candidate.findFirst({
      where: { id, orgId: session.orgId },
    });

    if (!candidate || !candidate.resumeStorageKey) {
      return NextResponse.json(
        { error: "Resume not found for this candidate." },
        { status: 404 }
      );
    }

    const fileBuffer = await readTenantResume(
      session.orgId,
      candidate.resumeStorageKey
    );

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": candidate.resumeMimeType || "application/pdf",
        "Content-Disposition": `inline; filename="${candidate.resumeFileName || "Resume.pdf"}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to load resume" },
      { status: 404 }
    );
  }
}
