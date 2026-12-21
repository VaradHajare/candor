"use client";

import React, { useEffect, useState } from "react";
import { Plus, SearchCheck, Database, Code2, ListChecks, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FeatureTour, TourStep, TourTriggerButton, FeatureHint } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

interface QuestionRow {
  id: string;
  type: "MCQ" | "CODE" | "SQL" | "TEXT";
  title: string;
  promptMd: string;
  difficulty: string;
  points: number;
  _count: { submissions: number };
}

const QUESTIONS_TOUR: TourStep[] = [
  {
    target: "q-add-btn",
    title: "Author SQL, DSA Coding & MCQ Problems",
    description:
      "Create custom SQL questions with CREATE TABLE schemas & hidden datasets, multi-language DSA problems, or conceptual MCQs.",
    howItWorks:
      "SQL questions spin up an ephemeral in-memory database per run with an interactive Schema Inspector and order-insensitive result-set grading.",
    placement: "bottom",
  },
  {
    target: "q-list",
    title: "Cross-Candidate Plagiarism Detection",
    description:
      "Click 'Plagiarism Scan' on any DSA or SQL problem to compare candidate submissions using token-shingle similarity.",
    howItWorks:
      "Comments and whitespace are stripped before Jaccard 4-shingle comparison, flagging pairs with ≥ 80% structural overlap.",
    placement: "top",
  },
];

export default function QuestionBankPage() {
  const { notify } = useToast();
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [typeFilter, setTypeFilter] = useState<"ALL" | "SQL" | "CODE" | "MCQ">("ALL");
  const [showNew, setShowNew] = useState(false);
  const [qType, setQType] = useState<"SQL" | "CODE" | "MCQ">("SQL");
  const [title, setTitle] = useState("");
  const [promptMd, setPromptMd] = useState("");
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [sqlSchemaSql, setSqlSchemaSql] = useState(
    "CREATE TABLE orders (id INT PRIMARY KEY, customer_id INT, amount INT);"
  );
  const [sqlSampleSeedSql, setSqlSampleSeedSql] = useState(
    "INSERT INTO orders VALUES (1, 10, 500), (2, 10, 800), (3, 20, 400);"
  );
  const [sqlExpectedQuery, setSqlExpectedQuery] = useState(
    "SELECT customer_id, SUM(amount) AS total FROM orders GROUP BY customer_id ORDER BY total DESC;"
  );

  const [plagiarismReport, setPlagiarismReport] = useState<{
    questionTitle: string;
    submissionsAnalyzed: number;
    pairs: Array<{
      candidateA: string;
      candidateB: string;
      similarityPct: number;
      flagged: boolean;
    }>;
  } | null>(null);

  async function load() {
    const res = await fetch("/api/questions");
    if (res.ok) {
      const j = await res.json();
      setQuestions(j.questions || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createQuestion(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: qType,
        title,
        promptMd,
        difficulty,
        points: 100,
        ...(qType === "SQL"
          ? {
              sqlSchemaSql,
              sqlSampleSeedSql,
              sqlHiddenSeedSql: sqlSampleSeedSql,
              sqlExpectedQuery,
              starterCode: { sql: "-- Write your SQL query here\nSELECT " },
            }
          : qType === "CODE"
            ? {
                starterCode: { python: "import sys\nprint(sys.stdin.read().strip())\n" },
                testCases: [
                  { name: "Sample 1", input: "hello\n", expectedOutput: "hello", hidden: false },
                ],
              }
            : {
                mcqOptions: [
                  { id: "a", text: "Option A" },
                  { id: "b", text: "Option B" },
                  { id: "c", text: "Option C" },
                ],
                mcqCorrect: ["a"],
              }),
      }),
    });
    if (res.ok) {
      setShowNew(false);
      setTitle("");
      setPromptMd("");
      notify(`${qType} question added to bank.`);
      load();
    } else {
      const j = await res.json();
      notify(j.error || "Failed to save question", "error");
    }
  }

  async function deleteQuestion(q: QuestionRow) {
    if (!confirm(`Delete question "${q.title}"?`)) return;
    const res = await fetch(`/api/questions?id=${encodeURIComponent(q.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify(`Deleted "${q.title}".`, "info");
      load();
    }
  }

  async function runPlagiarismCheck(questionId: string) {
    const res = await fetch("/api/questions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    if (res.ok) {
      const report = await res.json();
      setPlagiarismReport(report);
      notify(`Plagiarism scan complete (${report.submissionsAnalyzed} submissions analyzed).`, "info");
    }
  }

  const filtered =
    typeFilter === "ALL" ? questions : questions.filter((q) => q.type === typeFilter);

  return (
    <AppShell>
      <FeatureTour tourId="questions" pageName="Question Bank" steps={QUESTIONS_TOUR} />

      <div className="border-b border-[#E2E8F0] px-7 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">DSA Coding · First-Class SQL · MCQ</p>
            <h1 className="mt-0.5 text-lg font-bold text-[#0F172A]">Question Bank</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs font-medium">
              {(["ALL", "SQL", "CODE", "MCQ"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`rounded px-2.5 py-1 ${
                    typeFilter === t
                      ? "bg-white text-[#0F172A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {t === "CODE" ? "DSA" : t}
                </button>
              ))}
            </div>
            <TourTriggerButton tourId="questions" compact />
            <button
              data-tour="q-add-btn"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Question
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-7">
        {plagiarismReport && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 text-xs">
            <div className="flex items-center justify-between">
              <p className="font-bold text-[#0F172A]">
                Cross-Candidate Similarity Report — {plagiarismReport.questionTitle} (
                {plagiarismReport.submissionsAnalyzed} submissions)
              </p>
              <button
                onClick={() => setPlagiarismReport(null)}
                className="text-[#64748B] hover:text-[#0F172A]"
              >
                Dismiss
              </button>
            </div>
            {plagiarismReport.pairs.length === 0 ? (
              <p className="mt-2 text-[#475569]">
                Need at least 2 candidate submissions on this question to compare similarity pairs.
              </p>
            ) : (
              <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto">
                {plagiarismReport.pairs.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded border border-[#E2E8F0] bg-white px-3 py-1.5"
                  >
                    <span className="truncate">
                      {p.candidateA} ↔ {p.candidateB}
                    </span>
                    <span
                      className={`shrink-0 font-mono-code font-semibold ${
                        p.flagged ? "text-red-600" : "text-[#047857]"
                      }`}
                    >
                      {p.similarityPct}% overlap {p.flagged ? "(Flagged)" : "(Normal)"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div
          data-tour="q-list"
          className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
        >
          <div className="max-h-[calc(100vh-220px)] divide-y divide-[#E2E8F0] overflow-y-auto">
            {filtered.map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {q.type === "SQL" ? (
                      <Database className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    ) : q.type === "CODE" ? (
                      <Code2 className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    ) : (
                      <ListChecks className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    )}
                    <h2 className="truncate text-sm font-semibold text-[#0F172A]" title={q.title}>
                      {q.title}
                    </h2>
                    <span className="shrink-0 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono-code text-[10.5px] text-[#475569]">
                      {q.type}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#64748B]">{q.difficulty}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#64748B]">{q.promptMd}</p>
                </div>

                <div className="flex shrink-0 items-center gap-3 text-xs">
                  <span className="w-16 text-right text-[#64748B] tabular-nums">
                    {q._count.submissions} runs
                  </span>
                  {(q.type === "CODE" || q.type === "SQL") && (
                    <button
                      onClick={() => runPlagiarismCheck(q.id)}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#2563EB]"
                    >
                      <SearchCheck className="h-3.5 w-3.5" />
                      Plagiarism Scan
                    </button>
                  )}
                  <button
                    onClick={() => deleteQuestion(q)}
                    title="Delete question"
                    className="rounded border border-[#E2E8F0] bg-white p-1.5 text-[#94A3B8] hover:border-red-200 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="p-8 text-center text-xs text-[#64748B]">
                No questions in this category yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <h2 className="flex items-center text-base font-semibold text-[#0F172A]">
              Author New Question
              <FeatureHint
                title="Isolated SQL & Multi-Language Sandboxes"
                body="SQL questions execute inside an ephemeral in-memory database per run. Coding questions run with strict timeout kills and hidden test cases."
              />
            </h2>
            <form onSubmit={createQuestion} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569]">Type</label>
                  <select
                    value={qType}
                    onChange={(e) => setQType(e.target.value as "SQL" | "CODE" | "MCQ")}
                    className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
                  >
                    <option value="SQL">SQL Query (Schema + Sandbox)</option>
                    <option value="CODE">DSA Coding (Multi-Language)</option>
                    <option value="MCQ">Multiple Choice (MCQ)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569]">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569]">Title *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Monthly Revenue Growth by Cohort"
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569]">Problem Prompt *</label>
                <textarea
                  required
                  rows={3}
                  value={promptMd}
                  onChange={(e) => setPromptMd(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] p-2.5 text-sm"
                />
              </div>

              {qType === "SQL" && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">
                      Schema DDL (CREATE TABLE)
                    </label>
                    <textarea
                      rows={2}
                      value={sqlSchemaSql}
                      onChange={(e) => setSqlSchemaSql(e.target.value)}
                      className="font-mono-code mt-1 w-full rounded-md border border-[#E2E8F0] p-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">
                      Sample Seed Data (INSERT)
                    </label>
                    <textarea
                      rows={2}
                      value={sqlSampleSeedSql}
                      onChange={(e) => setSqlSampleSeedSql(e.target.value)}
                      className="font-mono-code mt-1 w-full rounded-md border border-[#E2E8F0] p-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">
                      Reference Solution Query
                    </label>
                    <textarea
                      rows={2}
                      value={sqlExpectedQuery}
                      onChange={(e) => setSqlExpectedQuery(e.target.value)}
                      className="font-mono-code mt-1 w-full rounded-md border border-[#E2E8F0] p-2 text-xs"
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="rounded-md border border-[#E2E8F0] px-3.5 py-2 text-xs font-medium text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Save Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
