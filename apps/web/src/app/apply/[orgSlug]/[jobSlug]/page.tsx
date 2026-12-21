"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  GraduationCap,
  User,
  Code2,
} from "lucide-react";
import { CandorLogo } from "@/components/CandorLogo";
import { FeatureTour, TourStep, TourTriggerButton } from "@/components/FeatureTour";

const APPLY_TOUR: TourStep[] = [
  {
    target: "apply-form-card",
    title: "Structured Academic & Resume Intake",
    description:
      "Submit your academic details (CGPA, branch, graduation year, backlogs) and upload a PDF/DOCX resume in one clean portal.",
    howItWorks:
      "Your resume is validated via binary file signature and stored privately (never on a public Google Drive folder).",
    placement: "right",
  },
  {
    target: "apply-eligibility-card",
    title: "Instant Auto-Eligibility Verification",
    description:
      "See in real time whether your academic profile meets all role cutoffs before you click Submit.",
    howItWorks:
      "If all criteria pass and an OA is linked to this drive, Candor immediately issues your personal timed assessment link upon submission.",
    placement: "left",
  },
];

interface JobPortalData {
  org: { name: string; slug: string };
  job: {
    id: string;
    slug: string;
    title: string;
    department: string;
    location: string;
    description: string;
    eligibilityRules: {
      minCgpa?: number;
      maxBacklogs?: number;
      allowedGradYears?: number[];
      requireResume?: boolean;
    };
    pipelineStages: string[];
    assessment?: { id: string; title: string; durationSec: number } | null;
  };
}

export default function PublicApplicationPortal() {
  const params = useParams<{ orgSlug: string; jobSlug: string }>();
  const [data, setData] = useState<JobPortalData | null>(null);
  const [loadError, setLoadError] = useState("");

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [college, setCollege] = useState("");
  const [degree, setDegree] = useState("B.Tech / B.S.");
  const [branch, setBranch] = useState("Computer Science");
  const [gradYear, setGradYear] = useState("2027");
  const [cgpa, setCgpa] = useState("8.50");
  const [activeBacklogs, setActiveBacklogs] = useState("0");
  const [tenthPct, setTenthPct] = useState("94.0");
  const [twelfthPct, setTwelfthPct] = useState("93.5");
  const [skillsInput, setSkillsInput] = useState("Python, SQL, TypeScript, C++");
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedResult, setSubmittedResult] = useState<{
    applicationId: string;
    oaInviteToken: string | null;
    eligibility: { status: string; passedChecks: string[]; failedChecks: string[] };
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!params?.orgSlug || !params?.jobSlug) return;
    fetch(`/api/apply/${params.orgSlug}/${params.jobSlug}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Portal unavailable");
        setData(j);
      })
      .catch((e) => setLoadError(e.message));
  }, [params?.orgSlug, params?.jobSlug]);

  // Live Auto-Eligibility Check preview matching approved mockup
  const liveEligibility = useMemo(() => {
    const rules = data?.job.eligibilityRules || {};
    const checks: Array<{ label: string; ok: boolean }> = [];
    const numCgpa = parseFloat(cgpa);
    const numBacklogs = parseInt(activeBacklogs, 10);
    const numGrad = parseInt(gradYear, 10);

    if (typeof rules.minCgpa === "number") {
      checks.push({
        label: `CGPA threshold met (≥ ${rules.minCgpa})`,
        ok: !Number.isNaN(numCgpa) && numCgpa >= rules.minCgpa,
      });
    }
    if (typeof rules.maxBacklogs === "number") {
      checks.push({
        label:
          rules.maxBacklogs === 0
            ? "0 Active Backlogs verified"
            : `Active Backlogs ≤ ${rules.maxBacklogs}`,
        ok: !Number.isNaN(numBacklogs) && numBacklogs <= rules.maxBacklogs,
      });
    }
    if (rules.allowedGradYears?.length) {
      checks.push({
        label: `${gradYear} Graduation Cohort`,
        ok: rules.allowedGradYears.includes(numGrad),
      });
    }
    checks.push({
      label: resumeFile ? `Resume attached (${resumeFile.name})` : "PDF / DOCX Resume attached",
      ok: Boolean(resumeFile),
    });

    const allOk = checks.every((c) => c.ok);
    return { checks, allOk };
  }, [data, cgpa, activeBacklogs, gradYear, resumeFile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("name", name);
      fd.set("email", email);
      fd.set("phone", phone);
      fd.set("college", college);
      fd.set("degree", degree);
      fd.set("branch", branch);
      fd.set("gradYear", gradYear);
      fd.set("cgpa", cgpa);
      fd.set("activeBacklogs", activeBacklogs);
      fd.set("tenthPct", tenthPct);
      fd.set("twelfthPct", twelfthPct);
      fd.set("skills", skillsInput);
      fd.set("githubUrl", githubUrl);
      fd.set("linkedinUrl", linkedinUrl);
      fd.set("consent", String(consent));
      if (resumeFile) {
        fd.set("resume", resumeFile);
      }

      const res = await fetch(`/api/apply/${params.orgSlug}/${params.jobSlug}`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.error || "Submission failed");
        return;
      }
      setSubmittedResult(json);
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#0F172A]">{loadError}</p>
          <Link href="/" className="mt-4 inline-block text-xs text-[#2563EB] hover:underline">
            Return to Candor
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Loading application portal...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <FeatureTour tourId="apply-portal" pageName="Application Portal" steps={APPLY_TOUR} autoStart={false} />
      {/* Minimal Top Bar matching approved Candidate Application Portal */}
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded bg-[#0F172A] text-xs font-bold text-white">
              {data.org.name[0]}
            </span>
            <span className="text-sm font-semibold text-[#0F172A]">{data.org.name}</span>
            <span className="text-slate-300">|</span>
            <span className="text-xs text-[#64748B]">Campus Careers</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#64748B]">
            <TourTriggerButton tourId="apply-portal" label="How it works" compact />
            <div className="flex items-center gap-2">
              <span>Powered by</span>
              <Link href="/">
                <CandorLogo size={18} />
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-12">
        {/* Main White Form Card */}
        <div
          data-tour="apply-form-card"
          className="rounded-lg border border-[#E2E8F0] bg-white p-7 shadow-xs lg:col-span-8"
        >
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
            {data.job.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#475569]">
            <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5">
              {data.job.location}
            </span>
            <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[#2563EB]">
              DSA + SQL OA
            </span>
            <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5">
              {data.job.pipelineStages.length} Rounds
            </span>
          </div>

          {/* 3-Step Progress Bar */}
          <div className="mt-6 grid grid-cols-3 border-b border-[#E2E8F0] pb-5 text-xs">
            <div className="flex items-center gap-2 font-medium text-[#2563EB]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2563EB] text-[11px] text-white">
                1
              </span>
              <span>Personal &amp; Academic</span>
            </div>
            <div className="flex items-center gap-2 font-medium text-[#475569]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#2563EB] text-[11px] text-[#2563EB]">
                2
              </span>
              <span>Resume &amp; Links</span>
            </div>
            <div
              className={`flex items-center gap-2 font-medium ${
                submittedResult ? "text-[#10B981]" : "text-[#94A3B8]"
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] ${
                  submittedResult
                    ? "border-[#10B981] bg-[#10B981] text-white"
                    : "border-[#E2E8F0] text-[#94A3B8]"
                }`}
              >
                3
              </span>
              <span>Confirmation</span>
            </div>
          </div>

          {submittedResult ? (
            <div className="py-8">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-6">
                <div className="flex items-center gap-2 text-base font-semibold text-[#047857]">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>{submittedResult.message}</span>
                </div>
                <p className="mt-2 text-sm text-[#475569]">
                  Eligibility Status:{" "}
                  <strong className="text-[#0F172A]">
                    {submittedResult.eligibility.status}
                  </strong>
                </p>

                {submittedResult.oaInviteToken ? (
                  <div className="mt-5 rounded-md border border-[#E2E8F0] bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Instant Assessment Invite Issued
                    </p>
                    <p className="mt-1 text-sm text-[#475569]">
                      You met all automated eligibility rules. You can launch your timed DSA +
                      SQL Online Assessment right now:
                    </p>
                    <Link
                      href={`/oa/${submittedResult.oaInviteToken}`}
                      className="mt-4 inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Launch Timed OA Workspace →
                    </Link>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-[#64748B]">
                    Our recruiting team will review your profile and reach out via email.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* Personal Details */}
                <div className="space-y-3.5">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    <User className="h-3.5 w-3.5" />
                    Personal Details
                  </h2>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">Full Name *</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">Phone Number</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Academic Details */}
                <div className="space-y-3.5">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    <GraduationCap className="h-3.5 w-3.5" />
                    Academic Details
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        College / University *
                      </label>
                      <input
                        required
                        value={college}
                        onChange={(e) => setCollege(e.target.value)}
                        placeholder="IIT Delhi"
                        className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">Degree</label>
                      <input
                        value={degree}
                        onChange={(e) => setDegree(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        Branch / Major
                      </label>
                      <input
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        Graduation Year
                      </label>
                      <select
                        value={gradYear}
                        onChange={(e) => setGradYear(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      >
                        <option value="2025">2025</option>
                        <option value="2026">2026</option>
                        <option value="2027">2027</option>
                        <option value="2028">2028</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        CGPA (out of 10) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="10"
                        required
                        value={cgpa}
                        onChange={(e) => setCgpa(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        Active Backlogs
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="20"
                        value={activeBacklogs}
                        onChange={(e) => setActiveBacklogs(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">10th %</label>
                      <input
                        type="number"
                        step="0.1"
                        value={tenthPct}
                        onChange={(e) => setTenthPct(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">12th %</label>
                      <input
                        type="number"
                        step="0.1"
                        value={twelfthPct}
                        onChange={(e) => setTwelfthPct(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Skills & Links */}
              <div className="space-y-3 border-t border-[#E2E8F0] pt-5">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                  <Code2 className="h-3.5 w-3.5" />
                  Skills &amp; Links
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">
                      Skills (comma-separated)
                    </label>
                    <input
                      value={skillsInput}
                      onChange={(e) => setSkillsInput(e.target.value)}
                      className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">GitHub URL</label>
                    <input
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                      placeholder="https://github.com/username"
                      className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">LinkedIn URL</label>
                    <input
                      value={linkedinUrl}
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                      placeholder="https://linkedin.com/in/username"
                      className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Resume Upload Dropzone */}
              <div className="space-y-2 border-t border-[#E2E8F0] pt-5">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                  <FileText className="h-3.5 w-3.5" />
                  Resume Upload (PDF or DOCX · Max 5 MB)
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-md border border-dashed border-blue-300 bg-blue-50/30 px-4 py-4 transition-colors hover:bg-blue-50/60">
                  <div className="flex items-center gap-3">
                    <Upload className="h-5 w-5 text-[#2563EB]" />
                    <div>
                      <p className="text-sm font-medium text-[#0F172A]">
                        {resumeFile
                          ? `${resumeFile.name} (${Math.round(resumeFile.size / 1024)} KB)`
                          : "Click to upload your Resume (PDF / DOCX)"}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Validated via binary signature · Stored securely with tenant isolation
                      </p>
                    </div>
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.docx,application/pdf"
                    onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              {submitError && (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {submitError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-5">
                <label className="flex items-center gap-2 text-xs text-[#475569]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="h-4 w-4 rounded border-[#E2E8F0] accent-[#2563EB]"
                  />
                  <span>
                    I consent to {data.org.name} storing my academic profile &amp; resume for this
                    hiring drive.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? "Submitting..." : "Submit Application"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right Side Auto-Eligibility Summary Card */}
        <div data-tour="apply-eligibility-card" className="space-y-4 lg:col-span-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <div
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${
                liveEligibility.allOk
                  ? "border-emerald-200 bg-emerald-50 text-[#047857]"
                  : "border-amber-200 bg-amber-50 text-[#B45309]"
              }`}
            >
              {liveEligibility.allOk ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {liveEligibility.allOk
                  ? "Auto-Eligibility Check: All criteria met"
                  : "Complete remaining eligibility criteria"}
              </span>
            </div>

            <ul className="mt-4 space-y-2.5 text-xs">
              {liveEligibility.checks.map((c) => (
                <li key={c.label} className="flex items-center gap-2 text-[#475569]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      c.ok ? "bg-[#10B981]" : "bg-slate-300"
                    }`}
                  />
                  <span className={c.ok ? "text-[#0F172A]" : "text-[#64748B]"}>
                    {c.label}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-6 space-y-2 border-t border-[#E2E8F0] pt-4 text-xs text-[#475569]">
              <p className="font-semibold text-[#0F172A]">Application Overview</p>
              <p>
                <span className="text-[#64748B]">Company:</span> {data.org.name}
              </p>
              <p>
                <span className="text-[#64748B]">Department:</span> {data.job.department}
              </p>
              <p>
                <span className="text-[#64748B]">Evaluation:</span>{" "}
                {data.job.assessment
                  ? `${data.job.assessment.title} (${Math.round(
                      data.job.assessment.durationSec / 60
                    )} min)`
                  : "Resume Screen + Live Rounds"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
