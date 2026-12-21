"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Upload,
  Plus,
  Share2,
  ArrowUpRight,
  Download,
  Check,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CodePlaybackPlayer, ReplaySnapshot, ReplayFlag } from "@/components/CodePlaybackPlayer";
import { FeatureTour, TourStep, TourTriggerButton, FeatureHint } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

interface ApplicationRow {
  id: string;
  currentStage: string;
  eligibilityStatus: string;
  eligibilityNotes: string;
  oaScore: number | null;
  sqlScore: number | null;
  integrityScore: number | null;
  candidate: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    college: string | null;
    degree: string | null;
    branch: string | null;
    gradYear: number | null;
    cgpa: number | null;
    tenthPct: number | null;
    twelfthPct: number | null;
    activeBacklogs: number;
    skillsJson: string;
    resumeFileName: string | null;
    resumeStorageKey: string | null;
  };
  attempts: Array<{
    id: string;
    inviteToken: string;
    status: string;
    integrityScore: number;
    integrityFlagsCount: number;
    integrityEvents: ReplayFlag[];
    replaySnapshots: ReplaySnapshot[];
  }>;
  interviewRooms: Array<{ id: string; title: string; type: string }>;
}

interface CandidatesPayload {
  org: { slug: string; name: string };
  jobs: Array<{ id: string; title: string; slug: string }>;
  activeJob: { id: string; title: string; slug: string } | null;
  kpis: {
    totalApplicants: number;
    eligibleCount: number;
    eligibleRate: number;
    avgOaScore: number;
    avgSqlScore: number;
    integrityVerifiedPct: number;
    flaggedCount: number;
  };
  applications: ApplicationRow[];
}

const STAGES = ["Applied", "OA", "GD", "Tech", "HR", "Offer"];

const CANDIDATES_TOUR: TourStep[] = [
  {
    target: "cand-actions",
    title: "Intake, Google Forms CSV Import & Invites",
    description:
      "Replace Google Forms with 'Share Apply Form', migrate existing spreadsheets via 'Import CSV', or manually invite individual candidates.",
    howItWorks:
      "Uploaded CSVs are auto-mapped to CGPA, Graduation Year, Backlogs, and Skills, screened against eligibility cutoffs, and issued unique OA links.",
    placement: "bottom",
  },
  {
    target: "cand-kpis",
    title: "Drive-Wide Funnel & Integrity Metrics",
    description:
      "Track total applicants, auto-screened eligibility rate, combined DSA + SQL OA average, and verified clean-session percentage at a glance.",
    howItWorks:
      "Metrics update in real time as students apply, submit code/SQL assessments, or trigger integrity signals.",
    placement: "bottom",
  },
  {
    target: "cand-filters",
    title: "Academic & Stage Filters",
    description:
      "Instantly shortlist candidates by minimum CGPA, graduation cohort, 0 active backlogs, or pipeline stage, and export filtered shortlists to CSV.",
    howItWorks:
      "Filtering runs server-side against multi-tenant candidate records with zero client lag even on large campus drives.",
    placement: "bottom",
  },
  {
    target: "cand-table",
    title: "Unified Candidate Directory",
    description:
      "Click any candidate row to inspect their full academic profile, view their verified PDF resume, and check explainable Integrity dots.",
    howItWorks:
      "Green dots (85-100) indicate natural coding sessions; amber dots highlight specific paste or tab-switch flags for human review (never blind auto-bans).",
    placement: "right",
  },
  {
    target: "cand-inspector",
    title: "Resume Viewer, Code Playback & Live Interview",
    description:
      "Switch between Overview, Full PDF Resume, and Code Playback timeline, then launch a Live Collaborative Interview Room or advance stages in one click.",
    howItWorks:
      "The inspector stays pinned and independently scrollable so adding hundreds of candidates never pushes your review controls out of reach.",
    placement: "left",
  },
];

function RecruiterCandidatesInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const [payload, setPayload] = useState<CandidatesPayload | null>(null);
  const [selectedJobId, setSelectedJobId] = useState(searchParams.get("jobId") || "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"overview" | "resume" | "playback">("overview");

  const [search, setSearch] = useState("");
  const [minCgpa, setMinCgpa] = useState("");
  const [gradYear, setGradYear] = useState("");
  const [maxBacklogs, setMaxBacklogs] = useState("");
  const [stage, setStage] = useState("ALL");

  const [copiedApply, setCopiedApply] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [csvText, setCsvText] = useState(
    'Full Name,Email,College,Branch,Graduation Year,CGPA,Active Backlogs,Skills\nDevansh Rao,devansh.rao@iitb.ac.in,IIT Bombay,Computer Science,2027,8.8,0,"Python, SQL, Go"\nMeera Joshi,meera.joshi@nitk.edu.in,NIT Surathkal,IT,2027,8.5,0,"Java, SQL, React"'
  );
  const [inviteForm, setInviteForm] = useState({
    name: "",
    email: "",
    college: "",
    branch: "Computer Science",
    cgpa: "8.5",
  });

  const loadCandidates = useCallback(async () => {
    const qs = new URLSearchParams();
    if (selectedJobId) qs.set("jobId", selectedJobId);
    if (search) qs.set("search", search);
    if (minCgpa) qs.set("minCgpa", minCgpa);
    if (gradYear) qs.set("gradYear", gradYear);
    if (maxBacklogs) qs.set("maxBacklogs", maxBacklogs);
    if (stage !== "ALL") qs.set("stage", stage);

    const res = await fetch(`/api/candidates?${qs.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as CandidatesPayload;
      setPayload(data);
      if (!selectedJobId && data.activeJob?.id) {
        setSelectedJobId(data.activeJob.id);
      }
      setSelectedId((prev) =>
        prev && data.applications.some((a) => a.id === prev)
          ? prev
          : data.applications[0]?.id ?? null
      );
    }
  }, [selectedJobId, search, minCgpa, gradYear, maxBacklogs, stage]);

  useEffect(() => {
    loadCandidates();
  }, [loadCandidates]);

  const selected =
    payload?.applications.find((a) => a.id === selectedId) ||
    payload?.applications[0] ||
    null;

  async function advanceStage(app: ApplicationRow) {
    const idx = STAGES.indexOf(app.currentStage);
    const nextStage = STAGES[Math.min(STAGES.length - 1, Math.max(0, idx + 1))];
    const res = await fetch(`/api/candidates/${app.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentStage: nextStage }),
    });
    if (res.ok) {
      notify(`Moved ${app.candidate.name} to ${nextStage}.`);
      loadCandidates();
    }
  }

  async function removeApplication(app: ApplicationRow, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm(`Remove ${app.candidate.name} from this drive?`)) return;
    const res = await fetch(`/api/candidates/${app.id}`, { method: "DELETE" });
    if (res.ok) {
      notify(`Removed ${app.candidate.name} from drive.`, "info");
      loadCandidates();
    } else {
      notify("Unable to remove candidate.", "error");
    }
  }

  async function openInterviewRoom(app: ApplicationRow) {
    if (app.interviewRooms[0]) {
      router.push(`/interview/${app.interviewRooms[0].id}`);
      return;
    }
    const res = await fetch("/api/interviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "TECH",
        title: `Technical Interview (${app.candidate.name})`,
        applicationId: app.id,
        jobId: payload?.activeJob?.id,
        activeLanguage: "python",
      }),
    });
    if (res.ok) {
      const { room } = await res.json();
      router.push(`/interview/${room.id}`);
    }
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/candidates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "CSV",
        jobId: payload?.activeJob?.id,
        csvText,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setShowCsvModal(false);
      notify(`Imported ${data.imported} candidates from CSV and issued OA links.`);
      loadCandidates();
    } else {
      notify(data.error || "CSV import failed", "error");
    }
  }

  async function handleManualInvite(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/candidates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "MANUAL",
        jobId: payload?.activeJob?.id,
        candidate: {
          name: inviteForm.name,
          email: inviteForm.email,
          college: inviteForm.college,
          branch: inviteForm.branch,
          gradYear: 2027,
          cgpa: parseFloat(inviteForm.cgpa) || 8.0,
          activeBacklogs: 0,
        },
      }),
    });
    if (res.ok) {
      setShowInviteModal(false);
      setInviteForm({ name: "", email: "", college: "", branch: "Computer Science", cgpa: "8.5" });
      notify("Candidate invited and OA invite token generated.");
      loadCandidates();
    } else {
      const j = await res.json();
      notify(j.error || "Failed to invite candidate", "error");
    }
  }

  function exportCsv() {
    if (!payload) return;
    const headers = [
      "Name",
      "Email",
      "College",
      "Branch",
      "Grad Year",
      "CGPA",
      "Backlogs",
      "OA Score",
      "SQL Score",
      "Integrity",
      "Stage",
    ];
    const rows = payload.applications.map((a) => [
      a.candidate.name,
      a.candidate.email,
      a.candidate.college || "",
      a.candidate.branch || "",
      a.candidate.gradYear || "",
      a.candidate.cgpa ?? "",
      a.candidate.activeBacklogs,
      a.oaScore ?? "",
      a.sqlScore ?? "",
      a.integrityScore ?? "",
      a.currentStage,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "candor-candidates.csv";
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${rows.length} candidate rows to CSV.`);
  }

  function copyShareForm() {
    if (!payload?.org || !payload?.activeJob) return;
    const url = `${window.location.origin}/apply/${payload.org.slug}/${payload.activeJob.slug}`;
    navigator.clipboard.writeText(url);
    setCopiedApply(true);
    notify("Shareable student application link copied to clipboard.");
    setTimeout(() => setCopiedApply(false), 2000);
  }

  const initials = (n: string) =>
    n
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <AppShell>
      <FeatureTour tourId="candidates" pageName="Candidates" steps={CANDIDATES_TOUR} />

      <div className="flex min-h-screen flex-col">
        {/* Top Page Header */}
        <div className="shrink-0 border-b border-[#E2E8F0] px-7 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-[#64748B]">
                Hiring Drives / {payload?.activeJob?.title || "Active Drive"}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                {payload && payload.jobs.length > 1 ? (
                  <select
                    value={selectedJobId}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="max-w-md truncate rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-base font-bold tracking-tight text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  >
                    {payload.jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <h1 className="truncate text-lg font-bold tracking-tight text-[#0F172A]">
                    {payload?.activeJob?.title || "Campus SWE & Data Drive (2027)"}
                  </h1>
                )}
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#047857]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Active
                </span>
              </div>
            </div>

            <div
              data-tour="cand-actions"
              className="flex shrink-0 flex-wrap items-center gap-2"
            >
              <TourTriggerButton tourId="candidates" label="Tour" compact />
              <button
                onClick={copyShareForm}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                {copiedApply ? (
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                ) : (
                  <Share2 className="h-3.5 w-3.5 text-[#64748B]" />
                )}
                {copiedApply ? "Link Copied" : "Share Apply Form"}
              </button>
              <button
                onClick={() => setShowCsvModal(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <Upload className="h-3.5 w-3.5 text-[#64748B]" />
                Import CSV
              </button>
              <button
                onClick={() => setShowInviteModal(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Invite Candidates
              </button>
            </div>
          </div>
        </div>

        {/* Flat Stripe-Style 4-Column Hairline KPI Strip (aligned across all breakpoints) */}
        <div
          data-tour="cand-kpis"
          className="grid shrink-0 grid-cols-2 border-b border-[#E2E8F0] bg-white lg:grid-cols-4"
        >
          <div className="border-b border-r border-[#E2E8F0] px-7 py-4 lg:border-b-0">
            <p className="text-xs font-medium text-[#64748B]">Total Applicants</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
              {payload?.kpis.totalApplicants ?? 0}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">Structured intake + CSV</p>
          </div>
          <div className="border-b border-[#E2E8F0] px-7 py-4 lg:border-b-0 lg:border-r">
            <p className="text-xs font-medium text-[#64748B]">Eligible (Auto-Screened)</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
              {payload?.kpis.eligibleCount ?? 0}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              {payload?.kpis.eligibleRate ?? 0}% pass rate
            </p>
          </div>
          <div className="border-r border-[#E2E8F0] px-7 py-4">
            <p className="text-xs font-medium text-[#64748B]">Avg OA &amp; SQL Score</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
              {payload?.kpis.avgOaScore ?? 0}%
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              DSA {payload?.kpis.avgOaScore ?? 0}% · SQL {payload?.kpis.avgSqlScore ?? 0}%
            </p>
          </div>
          <div className="px-7 py-4">
            <p className="inline-flex items-center text-xs font-medium text-[#64748B]">
              Integrity Verified
              <FeatureHint
                title="Explainable Integrity Score"
                body="Starts at 100 and subtracts weighted penalties for tab switches, fullscreen exits, large pastes, or DevTools events. Always reviewed by humans."
              />
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
              {payload?.kpis.integrityVerifiedPct ?? 100}%
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              {payload?.kpis.flaggedCount ?? 0} flagged for review
            </p>
          </div>
        </div>

        {/* Unified Inline Filter Toolbar */}
        <div
          data-tour="cand-filters"
          className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-7 py-2.5"
        >
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, college, skill..."
              className="w-full rounded-md border border-[#E2E8F0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={minCgpa}
              onChange={(e) => setMinCgpa(e.target.value)}
              className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#475569]"
            >
              <option value="">CGPA: Any</option>
              <option value="7.5">CGPA ≥ 7.5</option>
              <option value="8.0">CGPA ≥ 8.0</option>
              <option value="8.5">CGPA ≥ 8.5</option>
            </select>

            <select
              value={gradYear}
              onChange={(e) => setGradYear(e.target.value)}
              className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#475569]"
            >
              <option value="">Grad Year: All</option>
              <option value="2026">Grad 2026</option>
              <option value="2027">Grad 2027</option>
            </select>

            <select
              value={maxBacklogs}
              onChange={(e) => setMaxBacklogs(e.target.value)}
              className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#475569]"
            >
              <option value="">Backlogs: Any</option>
              <option value="0">0 Backlogs</option>
            </select>

            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#475569]"
            >
              <option value="ALL">Stage: All</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  Stage: {s}
                </option>
              ))}
            </select>

            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Fixed-Height Independent-Scroll Split Workspace (Adding 100+ rows NEVER shifts inspector or columns!) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:h-[calc(100vh-244px)] lg:min-h-[540px] lg:grid-cols-12">
          {/* Left: Fixed-Column Candidate Table with Sticky Header & Independent Scroll */}
          <div
            data-tour="cand-table"
            className="overflow-auto border-r border-[#E2E8F0] lg:col-span-8"
          >
            <table className="w-full min-w-[700px] table-fixed text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-white text-[11px] font-semibold uppercase tracking-wider text-[#64748B] shadow-[0_1px_0_#E2E8F0]">
                <tr>
                  <th className="w-[33%] px-6 py-3">Candidate</th>
                  <th className="w-[9%] px-3 py-3">CGPA</th>
                  <th className="w-[14%] px-3 py-3">Resume</th>
                  <th className="w-[11%] px-3 py-3">OA &amp; SQL</th>
                  <th className="w-[17%] px-3 py-3">Integrity</th>
                  <th className="w-[10%] px-3 py-3">Stage</th>
                  <th className="w-[6%] px-2 py-3 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {payload?.applications.map((app) => {
                  const isSelected = selected?.id === app.id;
                  const score = app.integrityScore ?? 100;
                  const flags = app.attempts[0]?.integrityFlagsCount ?? 0;
                  const isClear = score >= 85;
                  return (
                    <tr
                      key={app.id}
                      onClick={() => setSelectedId(app.id)}
                      className={`group cursor-pointer align-middle transition-colors ${
                        isSelected
                          ? "bg-[#F8FAFC] shadow-[inset_2.5px_0_0_#2563EB]"
                          : "bg-white hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-[#475569]">
                            {initials(app.candidate.name)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className="truncate text-[13px] font-semibold text-[#0F172A]"
                              title={app.candidate.name}
                            >
                              {app.candidate.name}
                            </p>
                            <p
                              className="truncate text-[11.5px] text-[#64748B]"
                              title={`${app.candidate.college || "University"} · ${app.candidate.branch || "Engineering"}`}
                            >
                              {app.candidate.college || "University"} ·{" "}
                              {app.candidate.branch || "Engineering"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono-code text-[12.5px] font-medium text-[#0F172A] tabular-nums">
                        {app.candidate.cgpa?.toFixed(2) ?? "-"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {app.candidate.resumeStorageKey ? (
                          <a
                            href={`/api/candidates/${app.candidate.id}/resume`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-0.5 font-medium text-[#475569] hover:text-[#2563EB]"
                          >
                            Resume.pdf
                            <ArrowUpRight className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-[#94A3B8]">None</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium text-[#0F172A] tabular-nums">
                        {app.oaScore !== null ? `${app.oaScore}%` : "Pending"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0F172A] tabular-nums">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              isClear ? "bg-[#10B981]" : "bg-[#F59E0B]"
                            }`}
                          />
                          {score} · {isClear ? "Clear" : `${flags || 1} flags`}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="inline-block rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                          {app.currentStage}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => removeApplication(app, e)}
                          title="Remove application"
                          className="rounded p-1 text-slate-300 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {payload && payload.applications.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-sm text-[#64748B]">
                      No candidates match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Right: Independently Scrollable Inspector Panel with Pinned Bottom Action Bar */}
          <div
            data-tour="cand-inspector"
            className="flex min-h-0 flex-col bg-white lg:col-span-4"
          >
            {selected ? (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-bold text-[#0F172A]">
                      {selected.candidate.name}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-[#64748B]">
                      {selected.candidate.college || "University"} ·{" "}
                      {selected.candidate.degree || "B.Tech"} {selected.candidate.branch} ·{" "}
                      {selected.candidate.gradYear || 2027}
                    </p>
                  </div>

                  {/* Underline Tab Switcher */}
                  <div className="mt-4 flex gap-5 border-b border-[#E2E8F0] text-xs font-medium">
                    {(["overview", "resume", "playback"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setInspectorTab(t)}
                        className={`pb-2.5 capitalize transition-colors ${
                          inspectorTab === t
                            ? "border-b-2 border-[#2563EB] text-[#2563EB]"
                            : "text-[#64748B] hover:text-[#0F172A]"
                        }`}
                      >
                        {t === "playback" ? "Code Playback" : t}
                      </button>
                    ))}
                  </div>

                  {inspectorTab === "overview" && (
                    <div className="mt-5 space-y-5">
                      <div className="grid grid-cols-3 divide-x divide-[#E2E8F0] rounded-md border border-[#E2E8F0]">
                        <div className="p-3">
                          <p className="text-[11px] text-[#64748B]">CGPA</p>
                          <p className="mt-0.5 text-sm font-bold text-[#0F172A] tabular-nums">
                            {selected.candidate.cgpa?.toFixed(2) ?? "-"}
                          </p>
                        </div>
                        <div className="p-3">
                          <p className="text-[11px] text-[#64748B]">12th</p>
                          <p className="mt-0.5 text-sm font-bold text-[#0F172A] tabular-nums">
                            {selected.candidate.twelfthPct
                              ? `${selected.candidate.twelfthPct}%`
                              : "-"}
                          </p>
                        </div>
                        <div className="p-3">
                          <p className="text-[11px] text-[#64748B]">Backlogs</p>
                          <p className="mt-0.5 text-sm font-bold text-[#0F172A] tabular-nums">
                            {selected.candidate.activeBacklogs}
                          </p>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#0F172A]">Resume Preview</span>
                          {selected.candidate.resumeStorageKey && (
                            <a
                              href={`/api/candidates/${selected.candidate.id}/resume`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 font-medium text-[#2563EB] hover:underline"
                            >
                              View full PDF <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                        {selected.candidate.resumeStorageKey ? (
                          <div className="mt-2 h-40 overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                            <iframe
                              src={`/api/candidates/${selected.candidate.id}/resume`}
                              title="Candidate Resume Preview"
                              className="h-full w-full"
                            />
                          </div>
                        ) : (
                          <p className="mt-2 rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                            No resume file uploaded (imported via CSV / manual invite).
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="mb-2 text-xs font-semibold text-[#0F172A]">
                          Code &amp; SQL Playback
                        </p>
                        <CodePlaybackPlayer
                          snapshots={selected.attempts[0]?.replaySnapshots || []}
                          flags={selected.attempts[0]?.integrityEvents || []}
                          compact
                        />
                      </div>

                      {selected.attempts[0]?.inviteToken && (
                        <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                          <span className="text-[#64748B]">OA Session Link: </span>
                          <Link
                            href={`/oa/${selected.attempts[0].inviteToken}`}
                            className="break-all font-mono-code text-[#2563EB] hover:underline"
                          >
                            /oa/{selected.attempts[0].inviteToken}
                          </Link>
                        </div>
                      )}
                    </div>
                  )}

                  {inspectorTab === "resume" && (
                    <div className="mt-4">
                      {selected.candidate.resumeStorageKey ? (
                        <iframe
                          src={`/api/candidates/${selected.candidate.id}/resume`}
                          title="Full Candidate Resume"
                          className="h-[420px] w-full rounded-md border border-[#E2E8F0]"
                        />
                      ) : (
                        <p className="text-xs text-[#64748B]">No resume uploaded.</p>
                      )}
                    </div>
                  )}

                  {inspectorTab === "playback" && (
                    <div className="mt-4 space-y-4">
                      <CodePlaybackPlayer
                        snapshots={selected.attempts[0]?.replaySnapshots || []}
                        flags={selected.attempts[0]?.integrityEvents || []}
                      />
                      {(selected.attempts[0]?.integrityEvents.length ?? 0) > 0 && (
                        <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                          <p className="text-xs font-semibold text-[#0F172A]">
                            Explainable Integrity Log
                          </p>
                          {selected.attempts[0].integrityEvents.map((ev) => (
                            <div
                              key={ev.id}
                              className="rounded border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs text-[#92400E]"
                            >
                              <span className="font-semibold">{ev.type}: </span>
                              {ev.summary}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Always-Visible Pinned Bottom Action Bar */}
                <div className="flex shrink-0 items-center gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <button
                    onClick={() => openInterviewRoom(selected)}
                    className="flex-1 rounded-md bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Open Interview Room
                  </button>
                  <button
                    onClick={() => advanceStage(selected)}
                    className="rounded-md border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                  >
                    Advance Stage
                  </button>
                </div>
              </>
            ) : (
              <div className="p-8 text-center text-xs text-[#64748B]">
                Select a candidate to inspect profile, resume, and playback.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Google Forms CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Import Candidates from Google Forms CSV
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Paste CSV rows exported from Google Forms / Sheets. Candor automatically maps Name,
              Email, College, Branch, Grad Year, CGPA, Backlogs, and Skills, screens eligibility,
              and generates OA invite links.
            </p>
            <form onSubmit={handleCsvImport} className="mt-4 space-y-3">
              <textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="font-mono-code w-full rounded-md border border-[#E2E8F0] p-3 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCsvModal(false)}
                  className="rounded-md border border-[#E2E8F0] px-3.5 py-2 text-xs font-medium text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Import &amp; Screen Candidates
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <h2 className="text-base font-semibold text-[#0F172A]">Invite Candidate</h2>
            <form onSubmit={handleManualInvite} className="mt-4 space-y-3">
              <input
                required
                placeholder="Full Name"
                value={inviteForm.name}
                onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Email"
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="College"
                  value={inviteForm.college}
                  onChange={(e) => setInviteForm({ ...inviteForm, college: e.target.value })}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="CGPA"
                  value={inviteForm.cgpa}
                  onChange={(e) => setInviteForm({ ...inviteForm, cgpa: e.target.value })}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="rounded-md border border-[#E2E8F0] px-3.5 py-2 text-xs font-medium text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Send OA Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function RecruiterCandidatesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
          Loading candidate directory...
        </div>
      }
    >
      <RecruiterCandidatesInner />
    </Suspense>
  );
}
