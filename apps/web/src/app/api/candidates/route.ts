import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, generateInviteToken, requireSession } from "@/lib/auth";
import {
  EligibilityRules,
  evaluateEligibility,
  mapGoogleFormRow,
  parseCsv,
} from "@/lib/eligibility";
import { recordAuditLog } from "@/lib/webhooks";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const minCgpa = parseFloat(searchParams.get("minCgpa") || "");
    const gradYear = parseInt(searchParams.get("gradYear") || "", 10);
    const maxBacklogs = parseInt(searchParams.get("maxBacklogs") || "", 10);
    const stage = searchParams.get("stage") || "";
    const jobId = searchParams.get("jobId") || "";

    const jobs = await prisma.jobOpening.findMany({
      where: { orgId: session.orgId },
      orderBy: { createdAt: "desc" },
      include: {
        assessment: { select: { id: true, title: true } },
        _count: { select: { applications: true } },
      },
    });

    const activeJobId = jobId || jobs[0]?.id;

    const applications = await prisma.application.findMany({
      where: {
        orgId: session.orgId,
        ...(activeJobId ? { jobId: activeJobId } : {}),
        ...(stage && stage !== "ALL" ? { currentStage: stage } : {}),
      },
      include: {
        candidate: true,
        job: { select: { id: true, title: true, slug: true } },
        attempts: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            integrityEvents: { orderBy: { occurredAt: "asc" } },
            replaySnapshots: { orderBy: { elapsedSec: "asc" } },
          },
        },
        interviewRooms: { orderBy: { createdAt: "desc" }, take: 1 },
        scorecards: {
          orderBy: { createdAt: "desc" },
          include: { reviewer: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const filtered = applications.filter((app) => {
      const c = app.candidate;
      if (!Number.isNaN(minCgpa) && (c.cgpa ?? 0) < minCgpa) return false;
      if (!Number.isNaN(gradYear) && c.gradYear !== gradYear) return false;
      if (!Number.isNaN(maxBacklogs) && c.activeBacklogs > maxBacklogs) return false;
      if (search) {
        const hay = [
          c.name,
          c.email,
          c.college || "",
          c.branch || "",
          c.skillsJson || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const totalApplicants = applications.length;
    const eligibleCount = applications.filter(
      (a) => a.eligibilityStatus === "ELIGIBLE"
    ).length;
    const scoredApps = applications.filter((a) => typeof a.oaScore === "number");
    const avgOaScore = scoredApps.length
      ? Number(
          (
            scoredApps.reduce((sum, a) => sum + (a.oaScore ?? 0), 0) /
            scoredApps.length
          ).toFixed(1)
        )
      : 0;
    const sqlApps = applications.filter((a) => typeof a.sqlScore === "number");
    const avgSqlScore = sqlApps.length
      ? Number(
          (
            sqlApps.reduce((sum, a) => sum + (a.sqlScore ?? 0), 0) /
            sqlApps.length
          ).toFixed(1)
        )
      : 0;
    const integrityApps = applications.filter(
      (a) => typeof a.integrityScore === "number"
    );
    const verifiedCount = integrityApps.filter(
      (a) => (a.integrityScore ?? 100) >= 85
    ).length;
    const integrityVerifiedPct = integrityApps.length
      ? Number(((verifiedCount / integrityApps.length) * 100).toFixed(1))
      : 100;
    const flaggedCount = integrityApps.length - verifiedCount;

    const org = await prisma.organization.findUnique({
      where: { id: session.orgId },
      select: { slug: true, name: true, planTier: true, candidateCredits: true, creditsUsed: true },
    });

    return NextResponse.json({
      org,
      jobs,
      activeJob: jobs.find((j) => j.id === activeJobId) || null,
      kpis: {
        totalApplicants,
        eligibleCount,
        eligibleRate: totalApplicants
          ? Number(((eligibleCount / totalApplicants) * 100).toFixed(1))
          : 0,
        avgOaScore,
        avgSqlScore,
        integrityVerifiedPct,
        flaggedCount,
      },
      applications: filtered,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load candidates" },
      { status: 500 }
    );
  }
}

/**
 * Supports either single manual candidate invite OR bulk Google Forms CSV import.
 */
export async function POST(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER"]);
    const body = (await req.json()) as {
      mode?: "MANUAL" | "CSV";
      jobId?: string;
      csvText?: string;
      candidate?: {
        name: string;
        email: string;
        college?: string;
        branch?: string;
        gradYear?: number;
        cgpa?: number;
        activeBacklogs?: number;
      };
    };

    const job = body.jobId
      ? await prisma.jobOpening.findFirst({
          where: { id: body.jobId, orgId: session.orgId },
        })
      : await prisma.jobOpening.findFirst({
          where: { orgId: session.orgId },
          orderBy: { createdAt: "desc" },
        });

    if (!job) {
      return NextResponse.json({ error: "Hiring drive not found." }, { status: 404 });
    }

    const rules = JSON.parse(job.eligibilityRulesJson || "{}") as EligibilityRules;
    const rowsToImport =
      body.mode === "CSV" && body.csvText
        ? parseCsv(body.csvText).map(mapGoogleFormRow)
        : body.candidate
          ? [
              {
                name: body.candidate.name,
                email: body.candidate.email.toLowerCase(),
                phone: null,
                college: body.candidate.college || null,
                degree: "B.Tech",
                branch: body.candidate.branch || null,
                gradYear: body.candidate.gradYear || 2027,
                cgpa: body.candidate.cgpa ?? null,
                tenthPct: null,
                twelfthPct: null,
                activeBacklogs: body.candidate.activeBacklogs ?? 0,
                skills: [],
                githubUrl: null,
                linkedinUrl: null,
              },
            ]
          : [];

    if (rowsToImport.length === 0) {
      return NextResponse.json(
        { error: "No valid candidate records found to import." },
        { status: 400 }
      );
    }

    let imported = 0;
    let skipped = 0;
    const createdInvites: Array<{ email: string; inviteToken: string | null }> = [];

    for (const row of rowsToImport) {
      if (!row.email || !row.name) {
        skipped++;
        continue;
      }

      const eligibility = evaluateEligibility(
        {
          cgpa: row.cgpa,
          activeBacklogs: row.activeBacklogs,
          gradYear: row.gradYear,
          branch: row.branch,
          hasResume: false,
        },
        { ...rules, requireResume: false }
      );

      const cand = await prisma.candidate.upsert({
        where: { orgId_email: { orgId: session.orgId, email: row.email } },
        update: {
          name: row.name,
          college: row.college,
          branch: row.branch,
          gradYear: row.gradYear,
          cgpa: row.cgpa,
          activeBacklogs: row.activeBacklogs,
        },
        create: {
          orgId: session.orgId,
          email: row.email,
          name: row.name,
          phone: row.phone,
          college: row.college,
          degree: row.degree,
          branch: row.branch,
          gradYear: row.gradYear,
          cgpa: row.cgpa,
          tenthPct: row.tenthPct,
          twelfthPct: row.twelfthPct,
          activeBacklogs: row.activeBacklogs,
          skillsJson: JSON.stringify(row.skills),
          githubUrl: row.githubUrl,
          linkedinUrl: row.linkedinUrl,
          source: body.mode === "CSV" ? "CSV" : "MANUAL",
        },
      });

      const app = await prisma.application.upsert({
        where: { jobId_candidateId: { jobId: job.id, candidateId: cand.id } },
        update: {
          eligibilityStatus: eligibility.status,
          eligibilityNotes: eligibility.notes,
        },
        create: {
          orgId: session.orgId,
          jobId: job.id,
          candidateId: cand.id,
          currentStage: job.assessmentId ? "OA" : "Applied",
          eligibilityStatus: eligibility.status,
          eligibilityNotes: eligibility.notes,
        },
      });

      let token: string | null = null;
      if (job.assessmentId) {
        const existingAttempt = await prisma.assessmentAttempt.findFirst({
          where: { applicationId: app.id },
        });
        if (!existingAttempt) {
          token = generateInviteToken();
          await prisma.assessmentAttempt.create({
            data: {
              orgId: session.orgId,
              assessmentId: job.assessmentId,
              applicationId: app.id,
              candidateId: cand.id,
              inviteToken: token,
              status: "INVITED",
            },
          });
        } else {
          token = existingAttempt.inviteToken;
        }
      }

      createdInvites.push({ email: row.email, inviteToken: token });
      imported++;
    }

    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: body.mode === "CSV" ? "candidates.csv_imported" : "candidate.invited",
      targetType: "JobOpening",
      targetId: job.id,
      metadata: { imported, skipped },
    });

    return NextResponse.json({ imported, skipped, createdInvites }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Import failed" },
      { status: 500 }
    );
  }
}
