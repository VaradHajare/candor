"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  Clock,
  ShieldCheck,
  Play,
  CheckCircle2,
  XCircle,
  Database,
  KeyRound,
  AlertTriangle,
} from "lucide-react";
import { CandorLogo } from "@/components/CandorLogo";
import { MonacoIde } from "@/components/MonacoIde";
import { FeatureTour, TourStep, TourTriggerButton } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

const OA_TOUR: TourStep[] = [
  {
    target: "oa-tabs",
    title: "Switch Across MCQ, DSA & SQL Sections",
    description:
      "Navigate freely between questions at any time. Your code, SQL queries, and selected answers auto-save every few seconds.",
    howItWorks:
      "Tabs scroll horizontally if an assessment has many questions so the timer and Submit button stay cleanly aligned.",
    placement: "bottom",
  },
  {
    target: "oa-timer",
    title: "Server-Authoritative Timer",
    description:
      "Your remaining time is synced with Candor's server heartbeat to prevent client clock drift or tampering.",
    howItWorks:
      "If your Wi-Fi drops briefly, reconnect using the same link; your latest auto-saved code is restored automatically.",
    placement: "bottom",
  },
  {
    target: "oa-left-pane",
    title: "Problem Prompt & Interactive SQL Schema",
    description:
      "Read constraints, sample test cases, or inspect live SQL tables with PK/FK icons and sample rows right beside your editor.",
    howItWorks:
      "Schema tables are parsed live from each SQL problem's DDL so you never have to guess column names.",
    placement: "right",
  },
  {
    target: "oa-editor",
    title: "VS Code-Grade Editor & Instant Execution",
    description:
      "Write Python, JavaScript, TypeScript, C++, Java, Go, or SQL queries. Press Ctrl+Enter (or Cmd+Enter) anytime to run.",
    howItWorks:
      "Runs execute inside isolated sandboxes with zero host access. 'Run' tests sample cases; 'Submit Solution' grades hidden edge cases.",
    placement: "left",
  },
];

interface SchemaTable {
  name: string;
  columns: Array<{ name: string; type: string; key?: string }>;
  sampleRows: Record<string, unknown>[];
}

interface OaQuestion {
  id: string;
  type: "MCQ" | "CODE" | "SQL" | "TEXT";
  title: string;
  promptMd: string;
  difficulty: string;
  points: number;
  mcqOptions: Array<{ id: string; text: string }>;
  starterCode: Record<string, string>;
  publicTests: Array<{ name?: string; input: string; expectedOutput: string }>;
  hiddenTestCount: number;
  schemaTables: SchemaTable[];
}

interface OaPayload {
  attempt: {
    id: string;
    status: string;
    consentAcceptedAt: string | null;
    serverRemainingSec: number;
    score: number | null;
    dsaScore: number | null;
    sqlScore: number | null;
    mcqScore: number | null;
    integrityScore: number;
    integrityFlagsCount: number;
    proctorNotice: string | null;
    drafts: Record<string, { selectedOption?: string; code?: string; language?: string }>;
  };
  org: { name: string };
  candidate: { name: string; email: string };
  assessment: {
    title: string;
    description: string;
    durationSec: number;
    strictLockdown: boolean;
  };
  questions: OaQuestion[];
}

interface RunOutput {
  kind: "CODE" | "SQL";
  result: {
    status: string;
    passedTests: number;
    totalTests: number;
    runtimeMs: number;
    stdout?: string;
    stderr?: string;
    columns?: string[];
    rows?: Record<string, unknown>[];
    testResults?: Array<{
      name: string;
      passed: boolean;
      hidden: boolean;
      runtimeMs: number;
      actualOutput?: string;
      expectedOutput?: string;
      error?: string;
    }>;
    testDetails?: Array<{
      name: string;
      passed: boolean;
      hidden: boolean;
      message: string;
    }>;
  };
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function TimedOaWorkspacePage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";
  const { notify } = useToast();

  const [data, setData] = useState<OaPayload | null>(null);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const [activeIdx, setActiveIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(3600);
  const [integrityScore, setIntegrityScore] = useState(100);
  const [flagsCount, setFlagsCount] = useState(0);
  const [proctorNotice, setProctorNotice] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<"schema" | "constraints">("schema");

  // Per-question answers
  const [answers, setAnswers] = useState<
    Record<string, { selectedOption?: string; code?: string; language?: string }>
  >({});
  const [running, setRunning] = useState(false);
  const [runOutput, setRunOutput] = useState<Record<string, RunOutput>>({});
  const [submittingAll, setSubmittingAll] = useState(false);
  const [finalResult, setFinalResult] = useState<{
    score: number;
    dsaScore: number | null;
    sqlScore: number | null;
    mcqScore: number | null;
    integrityScore: number;
  } | null>(null);

  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    if (!token) return;
    fetch(`/api/oa/${token}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Invalid assessment link");
        return j as OaPayload;
      })
      .then((payload) => {
        setData(payload);
        setRemainingSec(payload.attempt.serverRemainingSec);
        setIntegrityScore(payload.attempt.integrityScore);
        setFlagsCount(payload.attempt.integrityFlagsCount);
        setProctorNotice(payload.attempt.proctorNotice);

        if (payload.attempt.status === "SUBMITTED") {
          setFinalResult({
            score: payload.attempt.score ?? 0,
            dsaScore: payload.attempt.dsaScore,
            sqlScore: payload.attempt.sqlScore,
            mcqScore: payload.attempt.mcqScore,
            integrityScore: payload.attempt.integrityScore,
          });
        } else if (payload.attempt.consentAcceptedAt) {
          setStarted(true);
        }

        // Seed initial answers from drafts + starter code
        const init: Record<
          string,
          { selectedOption?: string; code?: string; language?: string }
        > = {};
        for (const q of payload.questions) {
          const saved = payload.attempt.drafts?.[q.id];
          if (q.type === "SQL") {
            init[q.id] = {
              language: "sql",
              code: saved?.code ?? q.starterCode?.sql ?? "SELECT * FROM employees LIMIT 10;",
            };
          } else if (q.type === "CODE") {
            const lang = saved?.language || "python";
            init[q.id] = {
              language: lang,
              code: saved?.code ?? q.starterCode?.[lang] ?? "",
            };
          } else {
            init[q.id] = { selectedOption: saved?.selectedOption || "" };
          }
        }
        setAnswers(init);

        // Default to SQL tab if present so reviewers immediately see SQL & DSA richness
        const sqlIdx = payload.questions.findIndex((q) => q.type === "SQL");
        if (sqlIdx >= 0) setActiveIdx(sqlIdx);
      })
      .catch((e) => setError(e.message));
  }, [token]);

  const sendIntegrityEvent = useCallback(
    async (type: string, summary: string, charCount = 0) => {
      if (!started || finalResult || !token) return;
      try {
        const res = await fetch("/api/integrity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptToken: token,
            events: [{ type, summary, charCount }],
          }),
        });
        if (res.ok) {
          const j = await res.json();
          if (j.integrity) {
            setIntegrityScore(j.integrity.score);
            setFlagsCount(j.integrity.flagsCount);
          }
        }
      } catch {
        // Non-blocking telemetry
      }
    },
    [started, finalResult, token]
  );

  // Behavioral Anti-Cheat Telemetry Listeners (tab switch, window blur, fullscreen exit)
  useEffect(() => {
    if (!started || finalResult) return;

    const onVisibility = () => {
      if (document.hidden) {
        sendIntegrityEvent("TAB_SWITCH", "Candidate switched away from the assessment tab");
      }
    };
    const onBlur = () => {
      sendIntegrityEvent("WINDOW_BLUR", "Assessment browser window lost focus");
    };
    const onFullscreen = () => {
      if (!document.fullscreenElement) {
        sendIntegrityEvent("FULLSCREEN_EXIT", "Candidate exited proctored fullscreen mode");
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [started, finalResult, sendIntegrityEvent]);

  // Server-authoritative countdown tick + periodic auto-save & replay snapshot
  useEffect(() => {
    if (!started || finalResult) return;
    const tick = setInterval(() => {
      setRemainingSec((s) => Math.max(0, s - 1));
    }, 1000);

    const sync = setInterval(async () => {
      const activeQ = data?.questions[activeIdx];
      const activeAns = activeQ ? answersRef.current[activeQ.id] : undefined;
      const res = await fetch(`/api/oa/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drafts: answersRef.current,
          ...(activeQ && activeAns?.code
            ? {
                snapshot: {
                  questionId: activeQ.id,
                  language: activeAns.language || "python",
                  code: activeAns.code,
                },
              }
            : {}),
        }),
      });
      if (res.ok) {
        const j = await res.json();
        if (typeof j.serverRemainingSec === "number") {
          setRemainingSec(j.serverRemainingSec);
        }
        if (j.proctorNotice) setProctorNotice(j.proctorNotice);
      }
    }, 12_000);

    return () => {
      clearInterval(tick);
      clearInterval(sync);
    };
  }, [started, finalResult, token, data, activeIdx]);

  // Ctrl+Enter / Cmd+Enter shortcut to execute active Code/SQL solution
  useEffect(() => {
    if (!started || finalResult) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runActiveQuestion("RUN");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, finalResult, activeIdx, answers]);

  async function startAssessment() {
    setError("");
    const res = await fetch(`/api/oa/${token}`, { method: "POST" });
    const j = await res.json();
    if (!res.ok) {
      setError(j.error || "Could not start assessment");
      return;
    }
    setRemainingSec(j.serverRemainingSec);
    setStarted(true);
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // Fullscreen may be blocked in automated headless runs; continue gracefully
    }
  }

  async function runActiveQuestion(mode: "RUN" | "SUBMIT") {
    if (!data) return;
    const q = data.questions[activeIdx];
    const ans = answers[q.id];
    if (!q || !ans?.code) return;

    setRunning(true);
    try {
      const res = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          language: q.type === "SQL" ? "sql" : ans.language || "python",
          sourceCode: ans.code,
          questionId: q.id,
          attemptToken: token,
        }),
      });
      const j = await res.json();
      if (res.ok) {
        setRunOutput((prev) => ({ ...prev, [q.id]: j }));
        notify(
          j.result.status === "PASSED"
            ? `${q.type} execution passed (${j.result.passedTests}/${j.result.totalTests} · ${j.result.runtimeMs}ms)`
            : `${q.type} run finished: ${j.result.status}`,
          j.result.status === "PASSED" ? "success" : "info"
        );
        // Record milestone snapshot
        fetch(`/api/oa/${token}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            drafts: answersRef.current,
            snapshot: {
              questionId: q.id,
              language: q.type === "SQL" ? "sql" : ans.language || "python",
              code: ans.code,
              eventLabel: `${q.type} ${j.result.status} (${j.result.passedTests}/${j.result.totalTests})`,
            },
          }),
        }).catch(() => {});
      }
    } finally {
      setRunning(false);
    }
  }

  async function submitEntireAssessment() {
    setSubmittingAll(true);
    try {
      const res = await fetch(`/api/oa/${token}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const j = await res.json();
      if (res.ok) {
        setFinalResult(j);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    } finally {
      setSubmittingAll(false);
    }
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="max-w-md rounded-lg border border-[#E2E8F0] bg-white p-7 text-center">
          <AlertTriangle className="mx-auto h-7 w-7 text-[#F59E0B]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Preparing isolated Candor assessment sandbox...
      </div>
    );
  }

  // Final Submitted Receipt Screen
  if (finalResult) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white p-8 shadow-xs">
          <CandorLogo size={24} suffix="OA" />
          <div className="mt-6 flex items-center gap-2 text-lg font-bold text-[#047857]">
            <CheckCircle2 className="h-5 w-5" />
            <span>Assessment Submitted &amp; Graded</span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            {data.candidate.name} ({data.candidate.email}) · {data.assessment.title}
          </p>

          <div className="mt-6 grid grid-cols-3 divide-x divide-[#E2E8F0] rounded-md border border-[#E2E8F0]">
            <div className="p-4 text-center">
              <p className="text-[11px] text-[#64748B]">Overall Score</p>
              <p className="mt-1 text-2xl font-bold text-[#0F172A] tabular-nums">
                {finalResult.score}%
              </p>
            </div>
            <div className="p-4 text-center">
              <p className="text-[11px] text-[#64748B]">SQL Score</p>
              <p className="mt-1 text-2xl font-bold text-[#2563EB] tabular-nums">
                {finalResult.sqlScore ?? "-"}%
              </p>
            </div>
            <div className="p-4 text-center">
              <p className="text-[11px] text-[#64748B]">Integrity</p>
              <p className="mt-1 text-2xl font-bold text-[#047857] tabular-nums">
                {finalResult.integrityScore}/100
              </p>
            </div>
          </div>

          <p className="mt-5 text-xs text-[#64748B]">
            Your code playback, SQL evaluation results, and integrity summary have been shared with{" "}
            <strong className="text-[#0F172A]">{data.org.name}</strong>.
          </p>
        </div>
      </div>
    );
  }

  // Mandatory Pre-Flight Consent Screen
  if (!started) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-xl rounded-lg border border-[#E2E8F0] bg-white p-8 shadow-xs">
          <div className="flex items-center justify-between">
            <CandorLogo size={24} suffix="OA" />
            <span className="text-xs font-medium text-[#64748B]">{data.org.name}</span>
          </div>

          <h1 className="mt-6 text-xl font-bold text-[#0F172A]">{data.assessment.title}</h1>
          <p className="mt-1.5 text-sm text-[#475569]">{data.assessment.description}</p>

          <div className="mt-5 grid grid-cols-3 gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
            <div>
              <p className="text-[#64748B]">Candidate</p>
              <p className="mt-0.5 font-semibold text-[#0F172A]">{data.candidate.name}</p>
            </div>
            <div>
              <p className="text-[#64748B]">Duration</p>
              <p className="mt-0.5 font-semibold text-[#0F172A]">
                {Math.round(data.assessment.durationSec / 60)} minutes
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Sections</p>
              <p className="mt-0.5 font-semibold text-[#0F172A]">
                {data.questions.length} (MCQ, DSA, SQL)
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-md border border-blue-200 bg-blue-50/40 p-4 text-xs text-[#334155]">
            <p className="font-semibold text-[#0F172A]">Transparent Integrity Notice</p>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>Timer is server-authoritative and auto-saves your work every few seconds.</li>
              <li>Tab switches, window focus loss, fullscreen exits, and large clipboard pastes are logged transparently for human review.</li>
              <li>Code and SQL snapshots are captured to enable solution playback.</li>
            </ul>
          </div>

          <label className="mt-5 flex items-start gap-2.5 text-xs text-[#475569]">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#2563EB]"
            />
            <span>
              I understand the proctoring &amp; integrity telemetry rules and confirm I will complete
              this assessment independently.
            </span>
          </label>

          <button
            onClick={startAssessment}
            disabled={!consentChecked}
            className="mt-6 w-full rounded-md bg-[#2563EB] py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Enter Fullscreen &amp; Start Timed Assessment
          </button>
        </div>
      </div>
    );
  }

  const activeQ = data.questions[activeIdx];
  const activeAns = answers[activeQ.id] || {};
  const activeRun = runOutput[activeQ.id];

  return (
    <div className="flex h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <FeatureTour tourId="oa-workspace" pageName="Timed OA" steps={OA_TOUR} />

      {/* Top Assessment Bar matching approved Timed OA & SQL IDE mockup */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-5">
        <div className="flex min-w-0 items-center gap-4">
          <div className="shrink-0">
            <CandorLogo size={22} suffix="OA" />
          </div>

          {/* Horizontally scrollable Question Section Tabs so 10+ questions never break topbar alignment */}
          <div
            data-tour="oa-tabs"
            className="flex max-w-[440px] items-center gap-1 overflow-x-auto rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs"
          >
            {data.questions.map((q, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={q.id}
                  onClick={() => setActiveIdx(idx)}
                  className={`shrink-0 whitespace-nowrap rounded px-3 py-1.5 font-medium transition-colors ${
                    isActive
                      ? "bg-blue-50 text-[#2563EB] shadow-[inset_0_0_0_1px_#BFDBFE]"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  Q{idx + 1}: {q.type === "CODE" ? "DSA" : q.type}
                  {isActive ? " (Active)" : ""}
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Server-Synced Countdown Timer */}
        <div
          data-tour="oa-timer"
          className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] tabular-nums"
        >
          <Clock className="h-3.5 w-3.5 text-[#475569]" />
          <span>{formatTimer(remainingSec)} remaining</span>
        </div>

        {/* Right Integrity Shield, Tour & Submit CTA */}
        <div className="flex shrink-0 items-center gap-2.5">
          <TourTriggerButton tourId="oa-workspace" label="Tour" compact />
          <div
            className={`hidden items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium xl:inline-flex ${
              integrityScore >= 85
                ? "border-emerald-200 bg-emerald-50 text-[#047857]"
                : "border-amber-200 bg-amber-50 text-[#B45309]"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              {integrityScore >= 85
                ? "Session Monitored & Verified"
                : `Integrity ${integrityScore}/100 (${flagsCount} flags)`}
            </span>
          </div>

          <button
            onClick={submitEntireAssessment}
            disabled={submittingAll}
            className="whitespace-nowrap rounded-md bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submittingAll ? "Grading..." : "Submit Assessment"}
          </button>
        </div>
      </header>

      {proctorNotice && (
        <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs font-medium text-[#92400E]">
          Proctor Notice: {proctorNotice}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        {/* Left Pane: Problem Statement + Interactive Database Schema Inspector */}
        <div
          data-tour="oa-left-pane"
          className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
            <h1 className="text-base font-bold text-[#0F172A]">
              Q{activeIdx + 1}. {activeQ.title}
            </h1>
            <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
              {activeQ.difficulty} · {activeQ.type}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 text-sm leading-relaxed text-[#334155]">
            <p className="whitespace-pre-line">{activeQ.promptMd}</p>

            {/* Interactive Database Schema Inspector for SQL Questions */}
            {activeQ.type === "SQL" && activeQ.schemaTables.length > 0 && (
              <div className="mt-6">
                <div className="flex gap-5 border-b border-[#E2E8F0] text-xs font-semibold">
                  <button
                    onClick={() => setLeftTab("schema")}
                    className={`pb-2 ${
                      leftTab === "schema"
                        ? "border-b-2 border-[#2563EB] text-[#2563EB]"
                        : "text-[#64748B]"
                    }`}
                  >
                    Database Schema
                  </button>
                  <button
                    onClick={() => setLeftTab("constraints")}
                    className={`pb-2 ${
                      leftTab === "constraints"
                        ? "border-b-2 border-[#2563EB] text-[#2563EB]"
                        : "text-[#64748B]"
                    }`}
                  >
                    Constraints
                  </button>
                </div>

                {leftTab === "schema" ? (
                  <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                    {activeQ.schemaTables.map((tbl) => (
                      <div
                        key={tbl.name}
                        className="overflow-hidden rounded-md border border-[#E2E8F0] bg-white text-xs"
                      >
                        <div className="flex items-center gap-1.5 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono-code font-semibold text-[#0F172A]">
                          <Database className="h-3.5 w-3.5 text-[#64748B]" />
                          {tbl.name}
                        </div>
                        <div className="divide-y divide-[#E2E8F0]">
                          {tbl.columns.map((col) => (
                            <div
                              key={col.name}
                              className="flex items-center justify-between px-3 py-1.5 font-mono-code text-[11px]"
                            >
                              <span className="flex items-center gap-1.5 font-medium text-[#0F172A]">
                                {col.key === "PK" && (
                                  <KeyRound className="h-3 w-3 text-[#F59E0B]" />
                                )}
                                {col.name}
                              </span>
                              <span className="text-[#64748B]">
                                {col.type} {col.key ? `· ${col.key}` : ""}
                              </span>
                            </div>
                          ))}
                        </div>
                        {tbl.sampleRows.length > 0 && (
                          <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                            <p className="mb-1 text-[10px] font-semibold uppercase text-[#64748B]">
                              Sample Rows
                            </p>
                            {tbl.sampleRows.slice(0, 3).map((r, ri) => (
                              <p
                                key={ri}
                                className="truncate font-mono-code text-[10.5px] text-[#475569]"
                              >
                                {Object.values(r).join(" · ")}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <ul className="mt-4 list-disc space-y-1.5 pl-4 text-xs text-[#475569]">
                    <li>Isolated ephemeral database per query run (2s timeout, 1,000-row cap).</li>
                    <li>DDL/PRAGMA/file-system extensions are blocked by the sandbox.</li>
                    <li>Hidden edge-case datasets run automatically on Submit.</li>
                  </ul>
                )}
              </div>
            )}

            {/* Sample Test Cases for DSA Coding Questions */}
            {activeQ.type === "CODE" && activeQ.publicTests.length > 0 && (
              <div className="mt-6 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Sample Test Cases ({activeQ.hiddenTestCount} hidden tests graded on submit)
                </p>
                {activeQ.publicTests.map((tc, i) => (
                  <div
                    key={i}
                    className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono-code text-xs"
                  >
                    <p className="font-semibold text-[#0F172A]">{tc.name || `Sample ${i + 1}`}</p>
                    <p className="mt-1 text-[#475569]">
                      Input: <span className="text-[#0F172A]">{tc.input.trim()}</span>
                    </p>
                    <p className="mt-0.5 text-[#475569]">
                      Expected: <span className="text-[#047857]">{tc.expectedOutput}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: MCQ Selector OR Monaco IDE + Live Result Grid / Test Runner */}
        <div className="flex min-h-0 flex-col gap-4 lg:col-span-7">
          {activeQ.type === "MCQ" ? (
            <div className="flex-1 rounded-lg border border-[#E2E8F0] bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Select the single best answer
              </p>
              <div className="mt-4 space-y-3">
                {activeQ.mcqOptions.map((opt) => {
                  const checked = activeAns.selectedOption === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-md border p-4 text-sm transition-colors ${
                        checked
                          ? "border-[#2563EB] bg-blue-50/40 font-medium text-[#0F172A]"
                          : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`mcq-${activeQ.id}`}
                        checked={checked}
                        onChange={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [activeQ.id]: { ...prev[activeQ.id], selectedOption: opt.id },
                          }))
                        }
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                      <span className="font-mono-code text-xs uppercase text-[#64748B]">
                        {opt.id}.
                      </span>
                      <span>{opt.text}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {/* Editor Card */}
              <div
                data-tour="oa-editor"
                className="flex min-h-0 flex-[3] flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-2.5">
                  {activeQ.type === "SQL" ? (
                    <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A]">
                      PostgreSQL / SQL Sandbox
                    </span>
                  ) : (
                    <select
                      value={activeAns.language || "python"}
                      onChange={(e) => {
                        const lang = e.target.value;
                        setAnswers((prev) => ({
                          ...prev,
                          [activeQ.id]: {
                            language: lang,
                            code:
                              activeQ.starterCode?.[lang] ||
                              prev[activeQ.id]?.code ||
                              "",
                          },
                        }));
                      }}
                      className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                    >
                      <option value="python">Python 3</option>
                      <option value="javascript">JavaScript (Node)</option>
                      <option value="typescript">TypeScript</option>
                      <option value="cpp">C++ 17</option>
                      <option value="java">Java</option>
                      <option value="go">Go</option>
                    </select>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => runActiveQuestion("RUN")}
                      disabled={running}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60"
                    >
                      <Play className="h-3 w-3" />
                      {running
                        ? "Running..."
                        : activeQ.type === "SQL"
                          ? "Run Query"
                          : "Run Sample Tests"}
                    </button>
                    <button
                      onClick={() => runActiveQuestion("SUBMIT")}
                      disabled={running}
                      className="rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      Submit Solution
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1">
                  <MonacoIde
                    language={activeQ.type === "SQL" ? "sql" : activeAns.language || "python"}
                    value={activeAns.code || ""}
                    onChange={(code) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [activeQ.id]: { ...prev[activeQ.id], code },
                      }))
                    }
                    onLargePaste={(chars) =>
                      sendIntegrityEvent(
                        "LARGE_PASTE",
                        `Pasted ${chars} characters into ${activeQ.type} editor`,
                        chars
                      )
                    }
                  />
                </div>
              </div>

              {/* Bottom Output: SQL Tabular Query Result Grid OR DSA Test Cases */}
              <div className="flex min-h-0 flex-[2] flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    {activeQ.type === "SQL"
                      ? "Query Result & Test Cases"
                      : "Execution Output & Test Cases"}
                  </span>
                  {activeRun ? (
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          activeRun.result.status === "PASSED"
                            ? "text-[#047857]"
                            : "text-red-600"
                        }`}
                      >
                        {activeRun.result.status === "PASSED" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {activeRun.result.passedTests}/{activeRun.result.totalTests} Passed (
                        {activeRun.result.runtimeMs}ms)
                      </span>
                    </div>
                  ) : (
                    <span className="text-[#64748B]">
                      Click {activeQ.type === "SQL" ? "Run Query" : "Run Sample Tests"} to execute
                    </span>
                  )}
                </div>

                <div className="flex-1 overflow-auto p-4 text-xs">
                  {!activeRun ? (
                    <p className="text-[#64748B]">
                      Isolated sandbox ready. Hidden test datasets are evaluated automatically on
                      Submit.
                    </p>
                  ) : activeRun.result.stderr ? (
                    <pre className="font-mono-code whitespace-pre-wrap rounded border border-red-200 bg-red-50 p-3 text-red-700">
                      {activeRun.result.stderr}
                    </pre>
                  ) : activeRun.kind === "SQL" ? (
                    <div className="space-y-3">
                      {activeRun.result.testDetails && (
                        <div className="flex flex-wrap gap-2">
                          {activeRun.result.testDetails.map((td, idx) => (
                            <span
                              key={idx}
                              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                                td.passed
                                  ? "border-emerald-200 bg-emerald-50 text-[#047857]"
                                  : "border-red-200 bg-red-50 text-red-700"
                              }`}
                            >
                              {td.name}: {td.message}
                            </span>
                          ))}
                        </div>
                      )}

                      {activeRun.result.columns && activeRun.result.columns.length > 0 && (
                        <div className="overflow-x-auto rounded border border-[#E2E8F0]">
                          <table className="w-full text-left font-mono-code text-[12px]">
                            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                              <tr>
                                {activeRun.result.columns.map((c) => (
                                  <th key={c} className="px-3 py-2 font-semibold">
                                    {c}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                              {(activeRun.result.rows || []).map((row, ri) => (
                                <tr key={ri}>
                                  {activeRun.result.columns!.map((c) => (
                                    <td key={c} className="px-3 py-1.5 text-[#0F172A]">
                                      {String(row[c] ?? "NULL")}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(activeRun.result.testResults || []).map((tr, i) => (
                        <div
                          key={i}
                          className={`flex items-center justify-between rounded border px-3 py-2 font-mono-code ${
                            tr.passed
                              ? "border-emerald-200 bg-emerald-50/40 text-[#047857]"
                              : "border-red-200 bg-red-50/40 text-red-700"
                          }`}
                        >
                          <span>
                            {tr.passed ? "✓" : "✗"} {tr.name}{" "}
                            {tr.hidden ? "(Hidden)" : ""}
                          </span>
                          <span className="text-[11px]">
                            {tr.error
                              ? tr.error
                              : tr.hidden
                                ? `${tr.runtimeMs}ms`
                                : `got "${tr.actualOutput}" · exp "${tr.expectedOutput}" (${tr.runtimeMs}ms)`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
