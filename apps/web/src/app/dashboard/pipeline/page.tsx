"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowLeft, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FeatureTour, TourStep, TourTriggerButton } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

const STAGES = ["Applied", "OA", "GD", "Tech", "HR", "Offer"];

const PIPELINE_TOUR: TourStep[] = [
  {
    target: "pipe-board",
    title: "Multi-Stage Hiring Pipeline",
    description:
      "Visualize every candidate across Applied, OA, Group Discussion, Technical, HR, and Offer rounds in fixed-height scrollable columns.",
    howItWorks:
      "Each stage column scrolls independently so adding 20+ candidates into OA or Applied never breaks horizontal alignment.",
    placement: "top",
  },
  {
    target: "pipe-first-card",
    title: "Unified Score, Integrity & AI Scorecard Card",
    description:
      "See OA %, SQL %, Integrity dot, and the latest AI-synthesized Interviewer Scorecard directly on each card.",
    howItWorks:
      "Use the Back/Advance controls at the bottom of any card to update a candidate's stage and automatically write an immutable Audit Log entry.",
    placement: "right",
  },
];

interface PipeApp {
  id: string;
  currentStage: string;
  oaScore: number | null;
  sqlScore: number | null;
  integrityScore: number | null;
  candidate: {
    name: string;
    college: string | null;
    cgpa: number | null;
    branch: string | null;
  };
  scorecards: Array<{ recommendation: string; aiSummary: string | null }>;
}

export default function PipelineKanbanPage() {
  const { notify } = useToast();
  const [apps, setApps] = useState<PipeApp[]>([]);

  async function load() {
    const res = await fetch("/api/candidates");
    if (res.ok) {
      const data = await res.json();
      setApps(data.applications || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function moveStage(app: PipeApp, nextStage: string) {
    const res = await fetch(`/api/candidates/${app.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentStage: nextStage }),
    });
    if (res.ok) {
      notify(`Moved ${app.candidate.name} → ${nextStage}.`);
      load();
    }
  }

  let taggedFirstCard = false;

  return (
    <AppShell>
      <FeatureTour tourId="pipeline" pageName="Pipeline" steps={PIPELINE_TOUR} />

      <div className="flex h-screen flex-col">
        <div className="shrink-0 border-b border-[#E2E8F0] px-7 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#64748B]">Phase 2 · End-to-End Hiring Workflow</p>
              <h1 className="mt-0.5 text-lg font-bold text-[#0F172A]">
                Multi-Stage Hiring Pipeline
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <TourTriggerButton tourId="pipeline" compact />
              <Link
                href="/dashboard/candidates"
                className="rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                Table View
              </Link>
            </div>
          </div>
        </div>

        {/* Fixed-height independent-scroll columns so adding dozens of candidates keeps every column aligned */}
        <div className="min-h-0 flex-1 overflow-x-auto p-6">
          <div
            data-tour="pipe-board"
            className="grid h-full min-w-[1120px] grid-cols-6 gap-4"
          >
            {STAGES.map((stage, stageIdx) => {
              const colApps = apps.filter((a) => a.currentStage === stage);
              const prevStage = STAGES[stageIdx - 1];
              const nextStage = STAGES[stageIdx + 1];
              return (
                <div
                  key={stage}
                  className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
                >
                  <div className="flex shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-white px-3.5 py-2.5">
                    <span className="text-xs font-bold text-[#0F172A]">{stage}</span>
                    <span className="font-mono-code rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-[#475569] tabular-nums">
                      {colApps.length}
                    </span>
                  </div>

                  <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2.5">
                    {colApps.map((app) => {
                      const integrity = app.integrityScore ?? 100;
                      const latestCard = app.scorecards[0];
                      const isTourCard = !taggedFirstCard;
                      if (isTourCard) taggedFirstCard = true;
                      return (
                        <div
                          key={app.id}
                          data-tour={isTourCard ? "pipe-first-card" : undefined}
                          className="rounded-md border border-[#E2E8F0] bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                        >
                          <p
                            className="truncate text-xs font-bold text-[#0F172A]"
                            title={app.candidate.name}
                          >
                            {app.candidate.name}
                          </p>
                          <p
                            className="mt-0.5 truncate text-[11px] text-[#64748B]"
                            title={`${app.candidate.college || "University"} · CGPA ${app.candidate.cgpa ?? "—"}`}
                          >
                            {app.candidate.college || "University"} · CGPA{" "}
                            {app.candidate.cgpa?.toFixed(2) ?? "—"}
                          </p>

                          <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-[11px] tabular-nums">
                            <span className="truncate font-medium text-[#475569]">
                              OA {app.oaScore ?? "—"}% · SQL {app.sqlScore ?? "—"}%
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#0F172A]">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  integrity >= 85 ? "bg-[#10B981]" : "bg-[#F59E0B]"
                                }`}
                              />
                              {integrity}
                            </span>
                          </div>

                          {latestCard && (
                            <div className="mt-2 rounded bg-blue-50/60 p-2 text-[10.5px] text-[#334155]">
                              <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB]">
                                <Sparkles className="h-2.5 w-2.5" />
                                {latestCard.recommendation.replace("_", " ")}
                              </span>
                              {latestCard.aiSummary && (
                                <p className="mt-0.5 line-clamp-2">{latestCard.aiSummary}</p>
                              )}
                            </div>
                          )}

                          <div className="mt-2.5 flex items-center gap-1.5">
                            {prevStage && (
                              <button
                                onClick={() => moveStage(app, prevStage)}
                                title={`Move back to ${prevStage}`}
                                className="flex items-center justify-center rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] text-[#64748B] hover:text-[#0F172A]"
                              >
                                <ArrowLeft className="h-3 w-3" />
                              </button>
                            )}
                            {nextStage && (
                              <button
                                onClick={() => moveStage(app, nextStage)}
                                className="flex flex-1 items-center justify-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] py-1 text-[11px] font-medium text-[#475569] hover:border-blue-300 hover:text-[#2563EB]"
                              >
                                <span className="truncate">To {nextStage}</span>
                                <ArrowRight className="h-3 w-3 shrink-0" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {colApps.length === 0 && (
                      <p className="py-8 text-center text-[11px] text-[#94A3B8]">
                        No candidates in {stage}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
