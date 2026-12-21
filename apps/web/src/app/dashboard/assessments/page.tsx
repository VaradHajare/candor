"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Link2, Shield, ExternalLink, Trash2, Copy } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FeatureTour, TourStep, TourTriggerButton, FeatureHint } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

interface AssessmentItem {
  id: string;
  title: string;
  description: string;
  durationSec: number;
  passingPct: number;
  strictLockdown: boolean;
  questions: Array<{
    question: { id: string; title: string; type: string; difficulty: string; points: number };
  }>;
  attempts: Array<{
    id: string;
    inviteToken: string;
    status: string;
    score: number | null;
    integrityScore: number;
    candidate: { name: string; email: string };
  }>;
}

interface QuestionOpt {
  id: string;
  title: string;
  type: string;
  difficulty: string;
}

const ASSESSMENTS_TOUR: TourStep[] = [
  {
    target: "oa-new-btn",
    title: "Compose Multi-Format Online Assessments",
    description:
      "Bundle MCQ, multi-language DSA Coding, and SQL Schema problems into a single timed assessment.",
    howItWorks:
      "Configure server-authoritative duration, passing threshold, and optional Phase 3 Strict Lockdown Desktop enforcement.",
    placement: "bottom",
  },
  {
    target: "oa-invite-btn",
    title: "Single-Use Signed Candidate Invite Links",
    description:
      "Generate a private OA link for any candidate without requiring them to register an account.",
    howItWorks:
      "Each link creates an isolated attempt with its own server timer, auto-saved drafts, code playback timeline, and integrity telemetry.",
    placement: "left",
  },
];

export default function AssessmentsPage() {
  const { notify } = useToast();
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [questions, setQuestions] = useState<QuestionOpt[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState("");
  const [durationMin, setDurationMin] = useState("60");
  const [strictLockdown, setStrictLockdown] = useState(false);
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);

  const [inviteAssessmentId, setInviteAssessmentId] = useState<string | null>(null);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  async function load() {
    const [aRes, qRes] = await Promise.all([
      fetch("/api/assessments"),
      fetch("/api/questions"),
    ]);
    if (aRes.ok) {
      const ad = await aRes.json();
      setAssessments(ad.assessments || []);
    }
    if (qRes.ok) {
      const qd = await qRes.json();
      setQuestions(qd.questions || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createAssessment(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE",
        title,
        durationSec: (parseInt(durationMin, 10) || 60) * 60,
        strictLockdown,
        questionIds: selectedQIds,
      }),
    });
    if (res.ok) {
      setShowCreate(false);
      setTitle("");
      setSelectedQIds([]);
      notify("Assessment created and ready for candidate invites.");
      load();
    } else {
      const j = await res.json();
      notify(j.error || "Failed to create assessment", "error");
    }
  }

  async function deleteAssessment(a: AssessmentItem) {
    if (!confirm(`Delete assessment "${a.title}"?`)) return;
    const res = await fetch(`/api/assessments?id=${encodeURIComponent(a.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify(`Deleted "${a.title}".`, "info");
      load();
    } else {
      notify("Only owners/admins can delete assessments.", "error");
    }
  }

  async function issueInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteAssessmentId) return;
    const res = await fetch("/api/assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "INVITE",
        assessmentId: inviteAssessmentId,
        candidateName: inviteName,
        candidateEmail: inviteEmail,
      }),
    });
    if (res.ok) {
      const j = await res.json();
      setGeneratedLink(j.inviteUrl);
      setInviteName("");
      setInviteEmail("");
      notify("Single-use OA invite link generated.");
      load();
    }
  }

  return (
    <AppShell>
      <FeatureTour tourId="assessments" pageName="Assessments" steps={ASSESSMENTS_TOUR} />

      <div className="border-b border-[#E2E8F0] px-7 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">Timed Online Assessments</p>
            <h1 className="mt-0.5 text-lg font-bold text-[#0F172A]">
              Assessment Builder (MCQ + DSA + SQL)
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <TourTriggerButton tourId="assessments" compact />
            <button
              data-tour="oa-new-btn"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New Assessment
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-7">
        {assessments.map((a, idx) => (
          <div
            key={a.id}
            className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2.5">
                  <h2 className="truncate text-sm font-bold text-[#0F172A]">{a.title}</h2>
                  {a.strictLockdown && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-semibold text-[#2563EB]">
                      <Shield className="h-3 w-3" />
                      Strict Lockdown
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                  {Math.round(a.durationSec / 60)} min · {a.questions.length} questions · Pass ≥{" "}
                  {a.passingPct}%
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  data-tour={idx === 0 ? "oa-invite-btn" : undefined}
                  onClick={() => {
                    setInviteAssessmentId(a.id);
                    setGeneratedLink(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                >
                  <Link2 className="h-3.5 w-3.5 text-[#2563EB]" />
                  Generate Candidate OA Link
                </button>
                <button
                  onClick={() => deleteAssessment(a)}
                  title="Delete assessment"
                  className="rounded-md border border-[#E2E8F0] bg-white p-1.5 text-[#94A3B8] hover:border-red-200 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Bounded scrollable sub-lists so adding 20+ questions/attempts stays cleanly aligned */}
            <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              <div className="p-5 lg:col-span-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Included Sections ({a.questions.length})
                </p>
                <ul className="mt-2.5 max-h-[260px] space-y-2 overflow-y-auto pr-1 text-xs">
                  {a.questions.map((aq, qIdx) => (
                    <li
                      key={aq.question.id}
                      className="flex items-center justify-between gap-3 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                    >
                      <span className="min-w-0 flex-1 truncate font-medium text-[#0F172A]">
                        Q{qIdx + 1}. {aq.question.title}
                      </span>
                      <span className="shrink-0 whitespace-nowrap font-mono-code text-[11px] text-[#475569]">
                        {aq.question.type} · {aq.question.points}pt
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-5 lg:col-span-7">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Recent Candidate Attempts ({a.attempts.length})
                </p>
                <div className="mt-2.5 max-h-[260px] divide-y divide-[#E2E8F0] overflow-y-auto rounded border border-[#E2E8F0] text-xs">
                  {a.attempts.length === 0 ? (
                    <p className="p-4 text-center text-[#94A3B8]">No attempts yet.</p>
                  ) : (
                    a.attempts.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-[#0F172A]">
                            {att.candidate.name}
                          </p>
                          <p className="truncate text-[11px] text-[#64748B]">
                            {att.candidate.email}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-4 whitespace-nowrap tabular-nums">
                          <span className="w-16 text-right text-[#475569]">
                            <strong>{att.score ?? "-"}%</strong>
                          </span>
                          <span className="w-20 text-right text-[#475569]">
                            Int: <strong>{att.integrityScore}</strong>
                          </span>
                          <Link
                            href={`/oa/${att.inviteToken}`}
                            className="inline-flex items-center gap-0.5 font-medium text-[#2563EB] hover:underline"
                          >
                            Open OA <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Assessment Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <h2 className="text-base font-semibold text-[#0F172A]">Create Assessment</h2>
            <form onSubmit={createAssessment} className="mt-4 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#475569]">Title *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Data Engineering OA (SQL + Python)"
                    className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569]">Minutes</label>
                  <input
                    type="number"
                    value={durationMin}
                    onChange={(e) => setDurationMin(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569]">
                  Select Questions ({selectedQIds.length} chosen)
                </label>
                <div className="mt-1.5 max-h-48 space-y-1.5 overflow-y-auto rounded border border-[#E2E8F0] p-2">
                  {questions.map((q) => {
                    const checked = selectedQIds.includes(q.id);
                    return (
                      <label
                        key={q.id}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded px-2 py-1.5 text-xs hover:bg-[#F8FAFC]"
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedQIds((prev) =>
                                checked ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                              )
                            }
                            className="shrink-0 accent-[#2563EB]"
                          />
                          <span className="truncate font-medium text-[#0F172A]">{q.title}</span>
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-mono-code text-[11px] text-[#64748B]">
                          {q.type} · {q.difficulty}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#475569]">
                <input
                  type="checkbox"
                  checked={strictLockdown}
                  onChange={(e) => setStrictLockdown(e.target.checked)}
                  className="accent-[#2563EB]"
                />
                <span>
                  Require Candor Lockdown Desktop Client
                  <FeatureHint
                    title="Strict OS-Level Lockdown"
                    body="Blocks standard web browsers and requires a signed attestation header from the Tauri Lockdown Desktop binary."
                  />
                </span>
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-md border border-[#E2E8F0] px-3.5 py-2 text-xs font-medium text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedQIds.length === 0}
                  className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Create Assessment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Generate Invite Modal */}
      {inviteAssessmentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <h2 className="text-base font-semibold text-[#0F172A]">Generate Single-Use OA Link</h2>
            <form onSubmit={issueInvite} className="mt-4 space-y-3">
              <input
                required
                placeholder="Candidate Name"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Candidate Email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              {generatedLink && (
                <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-[#047857]">Invite Ready:</p>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}${generatedLink}`);
                        notify("OA link copied to clipboard.");
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                  </div>
                  <Link
                    href={generatedLink}
                    className="mt-1 block break-all font-mono-code text-[#2563EB] underline"
                  >
                    {generatedLink}
                  </Link>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteAssessmentId(null)}
                  className="rounded-md border border-[#E2E8F0] px-3.5 py-2 text-xs font-medium text-[#475569]"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Generate Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
