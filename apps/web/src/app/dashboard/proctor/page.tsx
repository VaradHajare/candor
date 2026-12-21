"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldAlert, Clock, Send, RefreshCw, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FeatureTour, TourStep, TourTriggerButton } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

interface ProctorAttempt {
  id: string;
  inviteToken: string;
  status: string;
  score: number | null;
  integrityScore: number;
  integrityFlagsCount: number;
  lockdownVerified: boolean;
  expiresAt: string | null;
  proctorNotice: string | null;
  candidate: { name: string; email: string; college: string | null; cgpa: number | null };
  assessment: { title: string; strictLockdown: boolean };
}

interface ProctorEvent {
  id: string;
  type: string;
  severity: string;
  summary: string;
  occurredAt: string;
  attempt?: { candidate: { name: string } } | null;
  room?: { title: string } | null;
}

const PROCTOR_TOUR: TourStep[] = [
  {
    target: "proctor-sessions",
    title: "Live Exam Proctor Controls",
    description:
      "Monitor active campus assessments in real time. Send warning banners straight to a candidate's screen, grant +10 minute extensions, or force-close sessions.",
    howItWorks:
      "Changes sync immediately to the candidate's OA heartbeat and are recorded in the immutable organization Audit Log.",
    placement: "right",
  },
  {
    target: "proctor-stream",
    title: "Real-Time Behavioral Integrity Stream",
    description:
      "Watch tab switches, fullscreen exits, large pastes, and Tauri Lockdown process violations stream in chronologically.",
    howItWorks:
      "This stream scrolls independently so spikes during 1,000-student campus drives never distort the monitored sessions table.",
    placement: "left",
  },
];

export default function ProctorCommandCenterPage() {
  const { notify } = useToast();
  const [attempts, setAttempts] = useState<ProctorAttempt[]>([]);
  const [events, setEvents] = useState<ProctorEvent[]>([]);
  const [noticeText, setNoticeText] = useState<Record<string, string>>({});

  async function load() {
    const res = await fetch("/api/proctor");
    if (res.ok) {
      const j = await res.json();
      setAttempts(j.attempts || []);
      setEvents(j.recentEvents || []);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, []);

  async function runAction(
    attemptId: string,
    action: "EXTEND_TIMER" | "SEND_NOTICE" | "FORCE_SUBMIT"
  ) {
    const res = await fetch("/api/proctor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        attemptId,
        extraMinutes: 10,
        notice:
          noticeText[attemptId] ||
          "Please keep your assessment window focused and remain in fullscreen.",
      }),
    });
    if (res.ok) {
      notify(
        action === "EXTEND_TIMER"
          ? "Extended candidate timer by +10 minutes."
          : action === "SEND_NOTICE"
            ? "Proctor notice delivered to candidate's OA banner."
            : "Assessment session force-closed."
      );
      if (action === "SEND_NOTICE") {
        setNoticeText((p) => ({ ...p, [attemptId]: "" }));
      }
      load();
    } else {
      notify("Proctor action failed.", "error");
    }
  }

  const liveCount = attempts.filter((a) => a.status === "IN_PROGRESS").length;
  const flaggedCount = attempts.filter((a) => a.integrityScore < 85).length;

  return (
    <AppShell>
      <FeatureTour tourId="proctor" pageName="Proctor Center" steps={PROCTOR_TOUR} />

      <div className="flex h-screen flex-col">
        <div className="shrink-0 border-b border-[#E2E8F0] px-7 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#64748B]">
                Phase 3 · High-Concurrency Campus Exam Operations
              </p>
              <h1 className="mt-0.5 text-lg font-bold text-[#0F172A]">
                Live Proctor Command Center
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <TourTriggerButton tourId="proctor" compact />
              <button
                onClick={() => {
                  load();
                  notify("Proctor telemetry refreshed.", "info");
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh Telemetry
              </button>
            </div>
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-3 divide-x divide-[#E2E8F0] border-b border-[#E2E8F0] bg-white">
          <div className="px-7 py-4">
            <p className="text-xs text-[#64748B]">Active OA Sessions</p>
            <p className="mt-1 text-2xl font-bold text-[#0F172A] tabular-nums">{liveCount}</p>
          </div>
          <div className="px-7 py-4">
            <p className="text-xs text-[#64748B]">Sessions Flagged for Review</p>
            <p className="mt-1 text-2xl font-bold text-[#B45309] tabular-nums">{flaggedCount}</p>
          </div>
          <div className="px-7 py-4">
            <p className="text-xs text-[#64748B]">Recent Telemetry Signals</p>
            <p className="mt-1 text-2xl font-bold text-[#0F172A] tabular-nums">{events.length}</p>
          </div>
        </div>

        {/* Fixed-height dual independent scroll columns */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 p-7 lg:grid-cols-12">
          <div
            data-tour="proctor-sessions"
            className="flex min-h-0 flex-col space-y-3 lg:col-span-8"
          >
            <h2 className="shrink-0 text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Monitored Assessment Sessions ({attempts.length})
            </h2>

            <div className="min-h-0 flex-1 divide-y divide-[#E2E8F0] overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white">
              {attempts.map((a) => {
                const isClear = a.integrityScore >= 85;
                return (
                  <div key={a.id} className="space-y-3 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-[#0F172A]">
                            {a.candidate.name}
                          </p>
                          <span className="shrink-0 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono-code text-[10px] text-[#475569]">
                            {a.status}
                          </span>
                          {a.lockdownVerified && (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#2563EB]">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Lockdown Attested
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[#64748B]">
                          {a.candidate.college || "Candidate"} · {a.assessment.title}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-4 whitespace-nowrap text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              isClear ? "bg-[#10B981]" : "bg-[#F59E0B]"
                            }`}
                          />
                          Integrity {a.integrityScore}/100 ({a.integrityFlagsCount} flags)
                        </span>
                        <Link
                          href={`/oa/${a.inviteToken}`}
                          className="font-medium text-[#2563EB] hover:underline"
                        >
                          Inspect →
                        </Link>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={noticeText[a.id] || ""}
                        onChange={(e) =>
                          setNoticeText((p) => ({ ...p, [a.id]: e.target.value }))
                        }
                        placeholder="Send live warning/notice to candidate..."
                        className="min-w-[200px] flex-1 rounded border border-[#E2E8F0] px-2.5 py-1 text-xs"
                      />
                      <button
                        onClick={() => runAction(a.id, "SEND_NOTICE")}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <Send className="h-3 w-3" />
                        Send Notice
                      </button>
                      <button
                        onClick={() => runAction(a.id, "EXTEND_TIMER")}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <Clock className="h-3 w-3" />
                        +10 min
                      </button>
                      {a.status !== "SUBMITTED" && (
                        <button
                          onClick={() => runAction(a.id, "FORCE_SUBMIT")}
                          className="shrink-0 rounded border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Force Close
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            data-tour="proctor-stream"
            className="flex min-h-0 flex-col space-y-3 lg:col-span-4"
          >
            <h2 className="flex shrink-0 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
              <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B]" />
              Real-Time Integrity Stream
            </h2>
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white p-4">
              {events.length === 0 ? (
                <p className="text-xs text-[#64748B]">No anomalies recorded yet.</p>
              ) : (
                events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono-code text-[10.5px] font-semibold text-[#B45309]">
                        {ev.type} · {ev.severity}
                      </span>
                      <span className="shrink-0 text-[10.5px] text-[#64748B] tabular-nums">
                        {new Date(ev.occurredAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-medium text-[#0F172A]">
                      {ev.attempt?.candidate.name || ev.room?.title || "Session"}
                    </p>
                    <p className="mt-0.5 text-[#475569]">{ev.summary}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
