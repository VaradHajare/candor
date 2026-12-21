"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, ExternalLink, Copy, Check, Trash2, PauseCircle, PlayCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FeatureTour, TourStep, TourTriggerButton, FeatureHint } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

interface JobItem {
  id: string;
  slug: string;
  title: string;
  department: string;
  location: string;
  status: string;
  assessment?: { id: string; title: string; durationSec: number } | null;
  _count: { applications: number; interviewRooms: number };
}

const OVERVIEW_TOUR: TourStep[] = [
  {
    target: "overview-new-drive",
    title: "Create a Hiring Drive",
    description: "Launch a new campus or lateral hiring drive with built-in academic eligibility rules.",
    howItWorks:
      "Set minimum CGPA, max active backlogs, and link an OA. Candor automatically generates a public student intake portal to replace Google Forms.",
    placement: "bottom",
  },
  {
    target: "overview-launchers",
    title: "Core Platform Workspaces",
    description: "Jump straight into the Candidate Directory, Timed SQL & DSA OA Sandbox, or Live Collaborative Interview Room.",
    howItWorks:
      "Every module shares the same multi-tenant PostgreSQL candidate record so resumes, OA scores, and interview notes stay unified.",
    placement: "bottom",
  },
  {
    target: "overview-drives-list",
    title: "Shareable Student Intake Portals",
    description: "Each Hiring Drive exposes a clean public URL where candidates submit academic info and PDF/DOCX resumes.",
    howItWorks:
      "Click 'Copy Apply Form Link' to distribute to students or colleges. Eligible applicants automatically receive a single-use OA invite token.",
    placement: "top",
  },
];

export default function DashboardOverviewPage() {
  const { notify } = useToast();
  const [org, setOrg] = useState<{ name: string; slug: string } | null>(null);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [assessments, setAssessments] = useState<Array<{ id: string; title: string }>>([]);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("Engineering");
  const [minCgpa, setMinCgpa] = useState("7.5");
  const [maxBacklogs, setMaxBacklogs] = useState("0");
  const [assessmentId, setAssessmentId] = useState("");

  async function load() {
    const [jRes, aRes] = await Promise.all([
      fetch("/api/jobs"),
      fetch("/api/assessments"),
    ]);
    if (jRes.ok) {
      const jd = await jRes.json();
      setOrg(jd.org);
      setJobs(jd.jobs || []);
    }
    if (aRes.ok) {
      const ad = await aRes.json();
      setAssessments(ad.assessments || []);
      if (ad.assessments?.[0]) setAssessmentId((prev) => prev || ad.assessments[0].id);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createDrive(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        department,
        minCgpa: parseFloat(minCgpa) || 7.0,
        maxBacklogs: parseInt(maxBacklogs, 10) || 0,
        assessmentId: assessmentId || null,
      }),
    });
    if (res.ok) {
      setShowModal(false);
      setTitle("");
      notify("Hiring drive created with a live shareable intake portal.");
      load();
    } else {
      const j = await res.json();
      notify(j.error || "Could not create drive", "error");
    }
  }

  async function toggleStatus(job: JobItem) {
    const nextStatus = job.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    const res = await fetch("/api/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: job.id, status: nextStatus }),
    });
    if (res.ok) {
      notify(`Drive marked as ${nextStatus}.`, "info");
      load();
    }
  }

  async function deleteDrive(job: JobItem) {
    if (!confirm(`Delete hiring drive "${job.title}" and its applications?`)) return;
    const res = await fetch(`/api/jobs?id=${encodeURIComponent(job.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify(`Deleted "${job.title}".`, "info");
      load();
    } else {
      notify("Only workspace owners/admins can delete drives.", "error");
    }
  }

  function copyLink(slug: string) {
    if (!org) return;
    const url = `${window.location.origin}/apply/${org.slug}/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    notify("Public student application URL copied to clipboard.");
    setTimeout(() => setCopiedSlug(null), 2000);
  }

  return (
    <AppShell>
      <FeatureTour tourId="overview" pageName="Overview" steps={OVERVIEW_TOUR} />

      <div className="border-b border-[#E2E8F0] px-8 py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#64748B]">Workspace Overview</p>
            <h1 className="mt-0.5 truncate text-xl font-bold tracking-tight text-[#0F172A]">
              {org?.name || "Candor"} (Hiring Drives)
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <TourTriggerButton tourId="overview" />
            <button
              data-tour="overview-new-drive"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New Hiring Drive
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-8 p-8">
        {/* Quick Launchers */}
        <div
          data-tour="overview-launchers"
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <Link
            href="/dashboard/candidates"
            className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-blue-300"
          >
            <div>
              <p className="text-xs font-medium text-[#64748B]">Candidate Directory</p>
              <p className="mt-1 text-base font-semibold text-[#0F172A]">
                Filter by CGPA, Resumes &amp; Integrity
              </p>
            </div>
            <p className="mt-3 text-xs font-medium text-[#2563EB]">Open Directory →</p>
          </Link>
          <Link
            href={
              org?.slug === "acme-engineering"
                ? "/oa/demo-aarav-oa-token"
                : "/dashboard/assessments"
            }
            className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-blue-300"
          >
            <div>
              <p className="text-xs font-medium text-[#64748B]">Timed OA Sandbox</p>
              <p className="mt-1 text-base font-semibold text-[#0F172A]">
                Test DSA, SQL &amp; MCQ Environment
              </p>
            </div>
            <p className="mt-3 text-xs font-medium text-[#2563EB]">
              {org?.slug === "acme-engineering" ? "Launch Demo OA →" : "Manage Assessments →"}
            </p>
          </Link>
          <Link
            href={
              org?.slug === "acme-engineering"
                ? "/interview/demo-tech-round-2"
                : "/dashboard/interviews"
            }
            className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-blue-300"
          >
            <div>
              <p className="text-xs font-medium text-[#64748B]">Live Interview Room</p>
              <p className="mt-1 text-base font-semibold text-[#0F172A]">
                Video + Yjs IDE + AI Co-Pilot
              </p>
            </div>
            <p className="mt-3 text-xs font-medium text-[#2563EB]">
              {org?.slug === "acme-engineering" ? "Enter Demo Room →" : "Schedule & Join Rooms →"}
            </p>
          </Link>
        </div>

        {/* Hiring Drives Table (strict min-w-0 & shrink-0 alignment regardless of record count) */}
        <div
          data-tour="overview-drives-list"
          className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
        >
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-xs font-semibold text-[#475569]">
            <span className="inline-flex items-center">
              Active Hiring Drives &amp; Shareable Application Portals
              <FeatureHint
                title="Replaces Google Forms"
                body="Each drive generates a dedicated intake page collecting student academics, backlogs, skills, and validated PDF/DOCX resumes."
              />
            </span>
            <span className="font-mono-code text-[11px] text-[#64748B] tabular-nums">
              {jobs.length} drive{jobs.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="max-h-[460px] divide-y divide-[#E2E8F0] overflow-y-auto">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/50"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <Link
                      href={`/dashboard/candidates?jobId=${job.id}`}
                      className="truncate text-sm font-semibold text-[#0F172A] hover:text-[#2563EB]"
                      title={job.title}
                    >
                      {job.title}
                    </Link>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${
                        job.status === "ACTIVE" ? "text-[#047857]" : "text-[#64748B]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          job.status === "ACTIVE" ? "bg-[#10B981]" : "bg-slate-400"
                        }`}
                      />
                      {job.status}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#64748B]">
                    {job.department} · {job.location} ·{" "}
                    <span className="tabular-nums font-medium text-[#475569]">
                      {job._count.applications} applicants
                    </span>{" "}
                    · {job.assessment ? `OA: ${job.assessment.title}` : "No OA linked"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    onClick={() => copyLink(job.slug)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC]"
                  >
                    {copiedSlug === job.slug ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#10B981]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Apply Link
                      </>
                    )}
                  </button>
                  {org && (
                    <Link
                      href={`/apply/${org.slug}/${job.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#2563EB] hover:bg-blue-50"
                    >
                      Open Form <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  <button
                    onClick={() => toggleStatus(job)}
                    title={job.status === "ACTIVE" ? "Pause drive" : "Resume drive"}
                    className="rounded-md border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:text-[#0F172A]"
                  >
                    {job.status === "ACTIVE" ? (
                      <PauseCircle className="h-3.5 w-3.5" />
                    ) : (
                      <PlayCircle className="h-3.5 w-3.5 text-[#10B981]" />
                    )}
                  </button>
                  <button
                    onClick={() => deleteDrive(job)}
                    title="Delete drive"
                    className="rounded-md border border-[#E2E8F0] bg-white p-1.5 text-[#94A3B8] hover:border-red-200 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <h2 className="text-base font-semibold text-[#0F172A]">Create Hiring Drive</h2>
            <form onSubmit={createDrive} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#475569]">Drive Title *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Backend & SQL Campus Drive (2027)"
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Department</label>
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569]">Min CGPA</label>
                  <input
                    type="number"
                    step="0.1"
                    value={minCgpa}
                    onChange={(e) => setMinCgpa(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569]">Max Backlogs</label>
                  <input
                    type="number"
                    value={maxBacklogs}
                    onChange={(e) => setMaxBacklogs(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">
                  Auto-Assign Assessment (OA)
                </label>
                <select
                  value={assessmentId}
                  onChange={(e) => setAssessmentId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
                >
                  <option value="">None</option>
                  {assessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-md border border-[#E2E8F0] px-3.5 py-2 text-xs font-medium text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Create Drive
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
