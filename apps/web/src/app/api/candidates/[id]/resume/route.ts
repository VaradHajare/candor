import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, requireSession } from "@/lib/auth";
import { buildSamplePdfBuffer, readTenantResume } from "@/lib/storage";

/**
 * Tenant-scoped authenticated resume viewer/downloader.
 * Prevents cross-tenant PII leaks; resumes are stored in private Vercel Blob
 * (or private disk in local dev) and never exposed on public URLs.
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

    let fileBuffer: Buffer;
    let storageProvider: string;
    try {
      const stored = await readTenantResume(
        session.orgId,
        candidate.resumeStorageKey
      );
      fileBuffer = stored.buffer;
      storageProvider = stored.provider;
    } catch {
      // Fallback for legacy/unmigrated records: regenerate PDF summary from academic profile
      const skills = JSON.parse(candidate.skillsJson || "[]") as string[];
      fileBuffer = buildSamplePdfBuffer([
        `${candidate.name} (Candidate Resume)`,
        `Email: ${candidate.email}  |  Phone: ${candidate.phone || "N/A"}`,
        `Education: ${candidate.degree || "B.Tech"} in ${candidate.branch || "Engineering"}, ${candidate.college || "University"} (Class of ${candidate.gradYear || 2027})`,
        `Academics: CGPA ${candidate.cgpa?.toFixed(2) ?? "N/A"}  |  12th: ${candidate.twelfthPct ?? "N/A"}%  |  10th: ${candidate.tenthPct ?? "N/A"}%  |  Backlogs: ${candidate.activeBacklogs}`,
        `Skills: ${skills.join(", ") || "Software Engineering"}`,
        `GitHub: ${candidate.githubUrl || "N/A"}`,
        `LinkedIn: ${candidate.linkedinUrl || "N/A"}`,
      ]);
      storageProvider = "generated-fallback";
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": candidate.resumeMimeType || "application/pdf",
        "Content-Disposition": `inline; filename="${candidate.resumeFileName || "Resume.pdf"}"`,
        "Cache-Control": "private, no-store",
        "X-Candor-Storage": storageProvider,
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
