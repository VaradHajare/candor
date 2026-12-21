"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Code2,
  Database,
  PenTool,
  Play,
  Lock,
  ShieldCheck,
  RefreshCw,
  Star,
  CheckCircle2,
  ArrowUpRight,
  LogOut,
  Trash2,
  Copy,
} from "lucide-react";
import { CandorLogo } from "@/components/CandorLogo";
import { MonacoIde, RemoteCursor } from "@/components/MonacoIde";
import { WebRtcVideoPanel } from "@/components/WebRtcVideoPanel";
import { FeatureTour, TourStep, TourTriggerButton } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

const INTERVIEW_TOUR: TourStep[] = [
  {
    target: "int-modes",
    title: "Code IDE, SQL Sandbox & Whiteboard",
    description:
      "Switch smoothly between multi-language DSA coding, an isolated SQL query sandbox, and a System Design whiteboard inside one tab.",
    howItWorks:
      "Both interviewer and candidate stay in sync over Yjs CRDT WebSockets with live cursor indicators.",
    placement: "bottom",
  },
  {
    target: "int-video",
    title: "Built-In WebRTC Video & Question Switcher",
    description:
      "Toggle live camera, microphone, screen sharing, or load any DSA/SQL question from your Question Bank directly into the editor.",
    howItWorks:
      "No Zoom or Google Meet tab needed, keeping candidate focus inside one monitored browser context.",
    placement: "right",
  },
  {
    target: "int-editor",
    title: "Real-Time Collaborative Monaco Editor",
    description:
      "Watch every keystroke live and run code or SQL directly via 'Run' (or Ctrl+Enter) with instant stdout/tabular results below.",
    howItWorks:
      "Code changes sync through Candor's Yjs WebSocket server and persist to the interview record on every run.",
    placement: "top",
  },
  {
    target: "int-private-sidebar",
    title: "Private Interviewer-Only Sidebar",
    description:
      "Completely hidden from the candidate. Access AI verification follow-up prompts, embedded PDF Resume, live Integrity feed, and structured Scorecard.",
    howItWorks:
      "Click 'Analyze Live Code' anytime to generate sharp follow-up questions tailored to the candidate's exact implementation (catching second-screen fakers).",
    placement: "left",
  },
];

interface CopilotPrompt {
  id: string;
  category: string;
  question: string;
  rationale: string;
}

interface RoomPayload {
  room: {
    id: string;
    title: string;
    type: string;
    activeMode: "CODE" | "SQL" | "WHITEBOARD";
    activeLanguage: string;
    sharedCode: string;
    status: string;
    application: {
      id: string;
      oaScore: number | null;
      sqlScore: number | null;
      candidate: {
        id: string;
        name: string;
        email: string;
        college: string | null;
        branch: string | null;
        gradYear: number | null;
        cgpa: number | null;
        activeBacklogs: number;
        resumeStorageKey: string | null;
      };
      scorecards: Array<{
        id: string;
        recommendation: string;
        notes: string;
        aiSummary: string | null;
        reviewer: { name: string };
      }>;
    } | null;
    integrityEvents: Array<{
      id: string;
      type: string;
      severity: string;
      summary: string;
    }>;
  };
  isInterviewer: boolean;
  viewerName: string;
  integrity: { score: number; flagsCount: number; tier: string };
  questions: Array<{
    id: string;
    type: string;
    title: string;
    difficulty: string;
    promptMd: string;
    starterCodeJson: string | null;
  }>;
}

export default function LiveInterviewRoomPage() {
  const params = useParams<{ roomId: string }>();
  const router = useRouter();
  const { notify } = useToast();
  const roomId = params?.roomId || "";
  const [selectedPromptId, setSelectedPromptId] = useState("");

  const [data, setData] = useState<RoomPayload | null>(null);
  const [mode, setMode] = useState<"CODE" | "SQL" | "WHITEBOARD">("CODE");
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState("");
  const [sqlBuffer, setSqlBuffer] = useState(
    `WITH ranked AS (\n  SELECT d.dept_name AS department, e.name AS employee_name, e.salary,\n         DENSE_RANK() OVER (PARTITION BY d.dept_name ORDER BY e.salary DESC) AS rnk\n  FROM employees e\n  JOIN departments d ON e.dept_id = d.id\n)\nSELECT * FROM ranked WHERE rnk <= 3;`
  );
  const [dsaBuffer, setDsaBuffer] = useState("");
  const [remoteCursor, setRemoteCursor] = useState<RemoteCursor | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Run output
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<{
    kind: string;
    stdout?: string;
    stderr?: string;
    runtimeMs?: number;
    status?: string;
    columns?: string[];
    rows?: Record<string, unknown>[];
  } | null>(null);

  // Interviewer-only sidebar state
  const [sideTab, setSideTab] = useState<"copilot" | "resume" | "integrity" | "scorecard">(
    "copilot"
  );
  const [prompts, setPrompts] = useState<CopilotPrompt[]>([]);
  const [loadingPrompts, setLoadingPrompts] = useState(false);
  const [ratings, setRatings] = useState({
    problemSolving: 4,
    codeClarity: 4,
    systemsSql: 4,
  });
  const [notes, setNotes] = useState("");
  const [recommendation, setRecommendation] = useState("HIRE");
  const [advanceStage, setAdvanceStage] = useState("HR");
  const [scorecardSaved, setScorecardSaved] = useState<string | null>(null);

  // Whiteboard canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const fetchPrompts = useCallback(async (srcCode: string, lang: string) => {
    setLoadingPrompts(true);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: srcCode, language: lang }),
      });
      if (res.ok) {
        const j = await res.json();
        setPrompts(j.prompts || []);
      }
    } finally {
      setLoadingPrompts(false);
    }
  }, []);

  useEffect(() => {
    if (!roomId) return;
    fetch(`/api/interviews/${roomId}`)
      .then((r) => r.json())
      .then((j: RoomPayload) => {
        if (!j.room) return;
        setData(j);
        setMode(j.room.activeMode || "CODE");
        setLanguage(j.room.activeLanguage || "python");
        const initialCode = j.room.sharedCode || "";
        setCode(initialCode);
        if (j.room.activeMode === "SQL") {
          setSqlBuffer(initialCode);
        } else {
          setDsaBuffer(initialCode);
        }
        fetchPrompts(initialCode, j.room.activeLanguage || "python");
      });
  }, [roomId, fetchPrompts]);

  useEffect(() => {
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // Candidate-side focus/paste telemetry inside live interview
  useEffect(() => {
    if (!data || data.isInterviewer) return;
    const onBlur = () => {
      fetch("/api/integrity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          events: [
            {
              type: "WINDOW_BLUR",
              summary: "Candidate switched window during live coding interview",
            },
          ],
        }),
      }).catch(() => {});
    };
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [data, roomId]);

  async function runSandbox() {
    setRunning(true);
    try {
      const execLang = mode === "SQL" ? "sql" : language;
      const res = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "RUN",
          language: execLang,
          sourceCode: code,
        }),
      });
      const j = await res.json();
      if (res.ok) {
        setRunResult({
          kind: j.kind,
          stdout: j.result.stdout,
          stderr: j.result.stderr,
          runtimeMs: j.result.runtimeMs,
          status: j.result.status,
          columns: j.result.columns,
          rows: j.result.rows,
        });
      }
      // Persist code snapshot on run
      fetch(`/api/interviews/${roomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sharedCode: code,
          activeMode: mode,
          activeLanguage: execLang,
        }),
      }).catch(() => {});
    } finally {
      setRunning(false);
    }
  }

  async function saveScorecard(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/interviews/${roomId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ratings,
        notes,
        recommendation,
        advanceStage,
      }),
    });
    if (res.ok) {
      const j = await res.json();
      setScorecardSaved(j.scorecard?.aiSummary || "Scorecard saved.");
      notify("Scorecard saved & AI evaluation summary generated.");
    }
  }

  function loadBankQuestion(qId: string) {
    setSelectedPromptId(qId);
    const q = data?.questions.find((x) => x.id === qId);
    if (!q) return;
    const starter = q.starterCodeJson
      ? (JSON.parse(q.starterCodeJson) as Record<string, string>)
      : {};
    if (q.type === "SQL") {
      setMode("SQL");
      setCode(starter.sql || "SELECT * FROM employees LIMIT 10;");
    } else {
      setMode("CODE");
      const lang = starter[language] ? language : "python";
      setLanguage(lang);
      setCode(starter[lang] || Object.values(starter)[0] || "");
    }
    notify(`Loaded "${q.title}" into collaborative editor.`, "info");
  }

  function copyRoomLink() {
    navigator.clipboard.writeText(window.location.href);
    notify("Interview room link copied. Share with candidate.");
  }

  async function endInterview() {
    await fetch(`/api/interviews/${roomId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sharedCode: code, status: "COMPLETED" }),
    });
    router.push("/dashboard/interviews");
  }

  function switchMode(next: "CODE" | "SQL" | "WHITEBOARD") {
    if (mode === "CODE") setDsaBuffer(code);
    if (mode === "SQL") setSqlBuffer(code);
    setMode(next);
    if (next === "SQL") {
      setCode(sqlBuffer);
    } else if (next === "CODE") {
      setCode(
        dsaBuffer ||
          `from collections import Counter\nimport heapq\n\ndef topKFrequentEvents(events: list[int], k: int) -> list[int]:\n    count = Counter(events)\n    heap = []\n    for event_id, freq in count.items():\n        heapq.heappush(heap, (freq, event_id))\n        if len(heap) > k:\n            heapq.heappop(heap)\n    return sorted([event_id for freq, event_id in heap])\n\nprint(topKFrequentEvents([1, 1, 1, 2, 2, 3], 2))\n`
      );
    }
  }

  // Canvas drawing handlers
  function startDraw(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.strokeStyle = "#2563EB";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
  }

  function drawMove(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  }

  function endDraw() {
    drawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Connecting to Candor Live Interview Room...
      </div>
    );
  }

  const cand = data.room.application?.candidate;
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const secs = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div className="flex h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <FeatureTour tourId="interview-room" pageName="Live Interview" steps={INTERVIEW_TOUR} />

      {/* Top Bar matching approved Live Interview Room mockup */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <Link href="/dashboard/interviews" className="shrink-0">
            <CandorLogo size={22} />
          </Link>
          <span className="text-slate-300">|</span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[#0F172A]">{data.room.title}</p>
            <p className="truncate text-[11px] text-[#64748B]">
              {cand ? `${cand.name} · ${cand.college || "Candidate"}` : "Live Collaborative Session"}
            </p>
          </div>
        </div>

        {/* Center Mode Switcher: Code IDE / SQL Sandbox / Whiteboard */}
        <div
          data-tour="int-modes"
          className="flex shrink-0 items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs font-medium"
        >
          <button
            onClick={() => switchMode("CODE")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 ${
              mode === "CODE"
                ? "bg-white text-[#2563EB] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            Code IDE
          </button>
          <button
            onClick={() => switchMode("SQL")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 ${
              mode === "SQL"
                ? "bg-white text-[#2563EB] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            SQL Sandbox
          </button>
          <button
            onClick={() => switchMode("WHITEBOARD")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 ${
              mode === "WHITEBOARD"
                ? "bg-white text-[#2563EB] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Whiteboard
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <TourTriggerButton tourId="interview-room" label="Tour" compact />
          <button
            onClick={copyRoomLink}
            className="hidden items-center gap-1 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] xl:inline-flex"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </button>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono-code text-xs font-medium text-[#0F172A] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            REC {mins}:{secs}
          </span>
          <button
            onClick={endInterview}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            End Interview
          </button>
        </div>
      </header>

      {/* Main 3-Column Interview Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 p-3.5 lg:grid-cols-12">
        {/* Left Column: WebRTC Video Tiles + Problem Card */}
        <div
          data-tour="int-video"
          className="flex min-h-0 flex-col gap-3 overflow-y-auto lg:col-span-3"
        >
          <WebRtcVideoPanel
            localName={data.viewerName}
            peerName={cand?.name || "Candidate"}
          />

          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F172A]">Problem Prompt</span>
              <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-medium text-[#475569]">
                {mode === "SQL" ? "SQL" : "DSA"}
              </span>
            </div>
            {data.isInterviewer && data.questions.length > 0 && (
              <select
                value={selectedPromptId}
                onChange={(e) => loadBankQuestion(e.target.value)}
                className="mt-2 w-full rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-[#0F172A]"
              >
                <option value="">Load from Question Bank...</option>
                {data.questions.map((q) => (
                  <option key={q.id} value={q.id}>
                    [{q.type}] {q.title}
                  </option>
                ))}
              </select>
            )}
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              {selectedPromptId
                ? data.questions.find((q) => q.id === selectedPromptId)?.promptMd
                : mode === "SQL"
                  ? "Query the employees & departments tables to return the top 3 earners per department using DENSE_RANK()."
                  : "Given an array of event logs, return the k most frequent event IDs in O(n log k) time complexity."}
            </p>
          </div>
        </div>

        {/* Center Column: Collaborative Monaco IDE / SQL Sandbox / Whiteboard */}
        <div
          data-tour="int-editor"
          className={`flex min-h-0 flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white ${
            data.isInterviewer ? "lg:col-span-6" : "lg:col-span-9"
          }`}
        >
          {mode === "WHITEBOARD" ? (
            <div className="flex flex-1 flex-col">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs">
                <span className="font-semibold text-[#0F172A]">
                  System Design &amp; Architecture Whiteboard
                </span>
                <button
                  onClick={clearCanvas}
                  className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-[#475569] hover:text-[#0F172A]"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear Board
                </button>
              </div>
              <div className="candor-grid-bg flex-1 overflow-hidden p-3">
                <canvas
                  ref={canvasRef}
                  width={900}
                  height={560}
                  onMouseDown={startDraw}
                  onMouseMove={drawMove}
                  onMouseUp={endDraw}
                  onMouseLeave={endDraw}
                  className="h-full w-full cursor-crosshair rounded border border-[#E2E8F0] bg-white/80"
                />
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  {mode === "SQL" ? (
                    <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A]">
                      PostgreSQL / SQL
                    </span>
                  ) : (
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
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

                  {remoteCursor && (
                    <span className="rounded bg-[#2563EB] px-2 py-0.5 text-[11px] font-medium text-white">
                      {remoteCursor.name} (Ln {remoteCursor.line})
                    </span>
                  )}
                </div>

                <button
                  onClick={runSandbox}
                  disabled={running}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Play className="h-3 w-3" />
                  {running ? "Running..." : mode === "SQL" ? "Run Query" : "Run Code"}
                </button>
              </div>

              <div className="min-h-0 flex-[3]">
                <MonacoIde
                  roomId={roomId}
                  userName={data.viewerName}
                  role={data.isInterviewer ? "INTERVIEWER" : "CANDIDATE"}
                  language={mode === "SQL" ? "sql" : language}
                  value={code}
                  onChange={setCode}
                  onRemoteCursor={setRemoteCursor}
                />
              </div>

              {/* Terminal / SQL Result Output */}
              <div className="flex h-44 shrink-0 flex-col border-t border-[#E2E8F0] bg-[#F8FAFC]">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-1.5 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    {mode === "SQL" ? "SQL Result Grid" : "Terminal Output"}
                  </span>
                  {runResult && (
                    <span
                      className={`font-mono-code text-[11px] font-semibold ${
                        runResult.stderr ? "text-red-600" : "text-[#047857]"
                      }`}
                    >
                      {runResult.status} · {runResult.runtimeMs}ms
                    </span>
                  )}
                </div>
                <div className="flex-1 overflow-auto p-3 font-mono-code text-xs">
                  {!runResult ? (
                    <span className="text-[#64748B]">
                      Click Run to execute candidate code or SQL in the isolated sandbox.
                    </span>
                  ) : runResult.stderr ? (
                    <pre className="whitespace-pre-wrap text-red-600">{runResult.stderr}</pre>
                  ) : runResult.kind === "SQL" && runResult.columns?.length ? (
                    <table className="w-full text-left text-[11.5px]">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-[#475569]">
                          {runResult.columns.map((c) => (
                            <th key={c} className="px-2 py-1">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(runResult.rows || []).map((row, ri) => (
                          <tr key={ri} className="border-b border-[#E2E8F0]">
                            {runResult.columns!.map((c) => (
                              <td key={c} className="px-2 py-1 text-[#0F172A]">
                                {String(row[c] ?? "NULL")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <pre className="whitespace-pre-wrap text-[#0F172A]">
                      {runResult.stdout || "(No console output)"}
                    </pre>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Column: Private Interviewer-Only Sidebar */}
        {data.isInterviewer && (
          <div
            data-tour="int-private-sidebar"
            className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white lg:col-span-3"
          >
            {/* Tabs: AI Co-Pilot | Resume | Integrity | Scorecard */}
            <div className="grid grid-cols-4 border-b border-[#E2E8F0] text-center text-[11.5px] font-semibold">
              {(
                [
                  ["copilot", "AI Co-Pilot"],
                  ["resume", "Resume"],
                  ["integrity", "Integrity"],
                  ["scorecard", "Scorecard"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setSideTab(key)}
                  className={`py-3 transition-colors ${
                    sideTab === key
                      ? "border-b-2 border-[#2563EB] text-[#2563EB]"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* Private Notice Banner */}
              <div className="flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11.5px] font-medium text-[#92400E]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>Private (Hidden from candidate)</span>
              </div>

              {sideTab === "copilot" && (
                <>
                  {/* Live Integrity Summary Card */}
                  <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#047857]">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Integrity Live Status ({data.integrity.score}/100)</span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-[#334155]">
                      {data.integrity.flagsCount === 0
                        ? "Clean Session · 0 Tab Switches · Natural Typing Cadence"
                        : `${data.integrity.flagsCount} behavioral signals captured (inspect Integrity tab)`}
                    </p>
                  </div>

                  {/* AI Verification Prompts */}
                  <div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#0F172A]">AI Verification Prompts</p>
                      <button
                        onClick={() => fetchPrompts(code, mode === "SQL" ? "sql" : language)}
                        disabled={loadingPrompts}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${loadingPrompts ? "animate-spin" : ""}`}
                        />
                        Analyze Live Code
                      </button>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Tailored questions to verify authentic understanding:
                    </p>

                    <div className="mt-3 space-y-2.5">
                      {prompts.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                        >
                          <p className="font-mono-code text-[10px] font-semibold text-[#2563EB]">
                            {p.category.replace("_", " ")}
                          </p>
                          <p className="mt-1 font-medium leading-snug text-[#0F172A]">
                            &ldquo;{p.question}&rdquo;
                          </p>
                          <p className="mt-1 text-[11px] text-[#64748B]">{p.rationale}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {sideTab === "resume" && (
                <div className="space-y-3">
                  {cand ? (
                    <>
                      <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                        <p className="font-bold text-[#0F172A]">{cand.name}</p>
                        <p className="text-[#64748B]">
                          {cand.college} · {cand.branch} · {cand.gradYear}
                        </p>
                        <p className="mt-1 font-mono-code text-[11px] text-[#0F172A]">
                          CGPA: {cand.cgpa?.toFixed(2) ?? "-"} · Backlogs: {cand.activeBacklogs}
                        </p>
                      </div>
                      {cand.resumeStorageKey ? (
                        <>
                          <a
                            href={`/api/candidates/${cand.id}/resume`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                          >
                            Open Resume in New Tab <ArrowUpRight className="h-3 w-3" />
                          </a>
                          <iframe
                            src={`/api/candidates/${cand.id}/resume`}
                            title="Candidate Resume"
                            className="h-[380px] w-full rounded border border-[#E2E8F0]"
                          />
                        </>
                      ) : (
                        <p className="text-xs text-[#64748B]">No resume attached.</p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-[#64748B]">No candidate profile linked.</p>
                  )}
                </div>
              )}

              {sideTab === "integrity" && (
                <div className="space-y-2.5 text-xs">
                  <p className="font-semibold text-[#0F172A]">
                    Session Events ({data.room.integrityEvents.length})
                  </p>
                  {data.room.integrityEvents.length === 0 ? (
                    <p className="rounded border border-emerald-200 bg-emerald-50/50 p-3 text-[#047857]">
                      No anomalous events detected during this live session.
                    </p>
                  ) : (
                    data.room.integrityEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded border border-amber-200 bg-amber-50/50 p-2.5 text-[#92400E]"
                      >
                        <span className="font-semibold">{ev.type}: </span>
                        {ev.summary}
                      </div>
                    ))
                  )}
                </div>
              )}

              {sideTab === "scorecard" && (
                <form onSubmit={saveScorecard} className="space-y-3.5 text-xs">
                  {(
                    [
                      ["problemSolving", "Problem Solving"],
                      ["codeClarity", "Code Clarity"],
                      ["systemsSql", "SQL & Systems"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between">
                      <span className="font-medium text-[#0F172A]">{label}</span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setRatings((r) => ({ ...r, [key]: n }))}
                          >
                            <Star
                              className={`h-4 w-4 ${
                                n <= ratings[key]
                                  ? "fill-[#F59E0B] text-[#F59E0B]"
                                  : "text-slate-300"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}

                  <div>
                    <label className="block font-medium text-[#475569]">Recommendation</label>
                    <select
                      value={recommendation}
                      onChange={(e) => setRecommendation(e.target.value)}
                      className="mt-1 w-full rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="STRONG_HIRE">Strong Hire</option>
                      <option value="HIRE">Hire</option>
                      <option value="MAYBE">Maybe / Borderline</option>
                      <option value="NO_HIRE">No Hire</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-[#475569]">Move Candidate To</label>
                    <select
                      value={advanceStage}
                      onChange={(e) => setAdvanceStage(e.target.value)}
                      className="mt-1 w-full rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="HR">HR Round</option>
                      <option value="Offer">Offer</option>
                      <option value="Tech">Another Tech Round</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-[#475569]">Interviewer Notes</label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Clear heap complexity reasoning, handled ties cleanly..."
                      className="mt-1 w-full rounded border border-[#E2E8F0] p-2 text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-md bg-[#2563EB] py-2 font-semibold text-white hover:bg-blue-700"
                  >
                    Save Scorecard &amp; Generate AI Summary
                  </button>

                  {scorecardSaved && (
                    <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-[11.5px] text-[#047857]">
                      <div className="flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        AI Scorecard Summary Saved
                      </div>
                      <p className="mt-1 text-[#334155]">{scorecardSaved}</p>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
