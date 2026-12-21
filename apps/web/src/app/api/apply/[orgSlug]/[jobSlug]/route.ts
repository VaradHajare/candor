import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { evaluateEligibility, EligibilityRules } from "@/lib/eligibility";
import { saveTenantResume } from "@/lib/storage";
import { generateInviteToken } from "@/lib/auth";
import { dispatchOrgWebhooks, recordAuditLog } from "@/lib/webhooks";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(
  _req: Request,
  context: { params: Promise<{ orgSlug: string; jobSlug: string }> }
) {
  const { orgSlug, jobSlug } = await context.params;
  const org = await prisma.organization.findUnique({
    where: { slug: orgSlug },
    select: { id: true, name: true, slug: true },
  });
  if (!org) {
    return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  }

  const job = await prisma.jobOpening.findUnique({
    where: { orgId_slug: { orgId: org.id, slug: jobSlug } },
    include: { assessment: { select: { id: true, title: true, durationSec: true } } },
  });

  if (!job || !job.publicApplyEnabled) {
    return NextResponse.json(
      { error: "Application portal is closed or not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    org,
    job: {
      id: job.id,
      slug: job.slug,
      title: job.title,
      department: job.department,
      location: job.location,
      description: job.description,
      eligibilityRules: JSON.parse(job.eligibilityRulesJson || "{}"),
      pipelineStages: JSON.parse(job.pipelineStagesJson || "[]"),
      assessment: job.assessment,
    },
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ orgSlug: string; jobSlug: string }> }
) {
  try {
    const rl = checkRateLimit(`apply:${getClientIp(req)}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many applications from this network. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    const { orgSlug, jobSlug } = await context.params;
    const org = await prisma.organization.findUnique({ where: { slug: orgSlug } });
    if (!org) {
      return NextResponse.json({ error: "Organization not found." }, { status: 404 });
    }

    const job = await prisma.jobOpening.findUnique({
      where: { orgId_slug: { orgId: org.id, slug: jobSlug } },
    });
    if (!job || !job.publicApplyEnabled) {
      return NextResponse.json(
        { error: "This hiring drive is no longer accepting applications." },
        { status: 404 }
      );
    }

    const formData = await req.formData();
    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const phone = String(formData.get("phone") || "").trim() || null;
    const college = String(formData.get("college") || "").trim() || null;
    const degree = String(formData.get("degree") || "").trim() || null;
    const branch = String(formData.get("branch") || "").trim() || null;
    const gradYear = parseInt(String(formData.get("gradYear") || ""), 10) || null;
    const cgpa = parseFloat(String(formData.get("cgpa") || "")) || null;
    const tenthPct = parseFloat(String(formData.get("tenthPct") || "")) || null;
    const twelfthPct = parseFloat(String(formData.get("twelfthPct") || "")) || null;
    const activeBacklogs =
      parseInt(String(formData.get("activeBacklogs") || "0"), 10) || 0;
    const skillsRaw = String(formData.get("skills") || "");
    const skills = skillsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const githubUrl = String(formData.get("githubUrl") || "").trim() || null;
    const linkedinUrl = String(formData.get("linkedinUrl") || "").trim() || null;
    const portfolioUrl = String(formData.get("portfolioUrl") || "").trim() || null;
    const consent = formData.get("consent") === "true";

    if (!name || !email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid full name and email address are required." },
        { status: 400 }
      );
    }
    if (!consent) {
      return NextResponse.json(
        { error: "Please accept the data processing consent to submit." },
        { status: 400 }
      );
    }

    let resumeMeta: {
      storageKey: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    } | null = null;

    const resumeFile = formData.get("resume");
    if (resumeFile && resumeFile instanceof File && resumeFile.size > 0) {
      const arrayBuffer = await resumeFile.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      resumeMeta = await saveTenantResume(
        org.id,
        resumeFile.name,
        resumeFile.type,
        buffer
      );
    }

    const rules = JSON.parse(
      job.eligibilityRulesJson || "{}"
    ) as EligibilityRules;
    const eligibility = evaluateEligibility(
      {
        cgpa,
        activeBacklogs,
        gradYear,
        branch,
        hasResume: Boolean(resumeMeta),
      },
      rules
    );

    // Upsert candidate inside tenant
    const candidate = await prisma.candidate.upsert({
      where: { orgId_email: { orgId: org.id, email } },
      update: {
        name,
        phone,
        college,
        degree,
        branch,
        gradYear,
        cgpa,
        tenthPct,
        twelfthPct,
        activeBacklogs,
        skillsJson: JSON.stringify(skills),
        githubUrl,
        linkedinUrl,
        portfolioUrl,
        ...(resumeMeta
          ? {
              resumeStorageKey: resumeMeta.storageKey,
              resumeFileName: resumeMeta.fileName,
              resumeMimeType: resumeMeta.mimeType,
              resumeSizeBytes: resumeMeta.sizeBytes,
            }
          : {}),
      },
      create: {
        orgId: org.id,
        email,
        name,
        phone,
        college,
        degree,
        branch,
        gradYear,
        cgpa,
        tenthPct,
        twelfthPct,
        activeBacklogs,
        skillsJson: JSON.stringify(skills),
        githubUrl,
        linkedinUrl,
        portfolioUrl,
        resumeStorageKey: resumeMeta?.storageKey ?? null,
        resumeFileName: resumeMeta?.fileName ?? null,
        resumeMimeType: resumeMeta?.mimeType ?? null,
        resumeSizeBytes: resumeMeta?.sizeBytes ?? null,
        source: "FORM",
      },
    });

    // Duplicate application guard per (jobId, candidateId)
    const existingApp = await prisma.application.findUnique({
      where: { jobId_candidateId: { jobId: job.id, candidateId: candidate.id } },
      include: { attempts: { take: 1, orderBy: { createdAt: "desc" } } },
    });

    if (existingApp) {
      return NextResponse.json(
        {
          alreadyApplied: true,
          applicationId: existingApp.id,
          eligibility,
          oaInviteToken: existingApp.attempts[0]?.inviteToken ?? null,
          message:
            "Your application for this drive was already received and your profile details have been updated.",
        },
        { status: 200 }
      );
    }

    const application = await prisma.application.create({
      data: {
        orgId: org.id,
        jobId: job.id,
        candidateId: candidate.id,
        currentStage: eligibility.status === "ELIGIBLE" && job.assessmentId ? "OA" : "Applied",
        eligibilityStatus: eligibility.status,
        eligibilityNotes: eligibility.notes,
      },
    });

    // Auto-issue OA invite link if eligible & job has a linked assessment
    let oaInviteToken: string | null = null;
    if (eligibility.status === "ELIGIBLE" && job.assessmentId) {
      oaInviteToken = generateInviteToken();
      await prisma.assessmentAttempt.create({
        data: {
          orgId: org.id,
          assessmentId: job.assessmentId,
          applicationId: application.id,
          candidateId: candidate.id,
          inviteToken: oaInviteToken,
          status: "INVITED",
        },
      });
      await prisma.organization.update({
        where: { id: org.id },
        data: { creditsUsed: { increment: 1 } },
      });
    }

    await recordAuditLog({
      orgId: org.id,
      actorEmail: email,
      action: "application.submitted",
      targetType: "Application",
      targetId: application.id,
      metadata: {
        jobTitle: job.title,
        eligibilityStatus: eligibility.status,
        hasResume: Boolean(resumeMeta),
      },
    });

    dispatchOrgWebhooks(org.id, "application.created", {
      applicationId: application.id,
      candidateName: name,
      candidateEmail: email,
      college,
      cgpa,
      eligibilityStatus: eligibility.status,
    }).catch(() => {});

    return NextResponse.json(
      {
        applicationId: application.id,
        eligibility,
        oaInviteToken,
        message: "Application submitted successfully.",
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit application" },
      { status: 400 }
    );
  }
}
