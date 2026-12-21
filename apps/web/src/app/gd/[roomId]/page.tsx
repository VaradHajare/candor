"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Mic, Hand, Clock, BarChart3, Plus, UserMinus, Copy } from "lucide-react";
import { CandorLogo } from "@/components/CandorLogo";
import { FeatureTour, TourStep, TourTriggerButton } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

interface GdParticipant {
  id: string;
  name: string;
  college?: string;
  speakingSec: number;
  score: number;
  handRaised?: boolean;
}

const GD_TOUR: TourStep[] = [
  {
    target: "gd-topic",
    title: "Structured Group Discussion Topic & Timer",
    description:
      "Host 4–12 candidate campus group discussions with a clear prompt and synchronized countdown timer.",
    howItWorks:
      "Add or remove participants live without disturbing the grid layout, and track who currently holds the floor.",
    placement: "bottom",
  },
  {
    target: "gd-grid",
    title: "Speaker Tracking & Raise-Hand Queue",
    description:
      "Click 'Track Speaking' on whichever candidate is speaking to record fair airtime automatically, or flag raised hands.",
    howItWorks:
      "Speaking seconds stream into the right-hand Distribution Analytics panel in real time.",
    placement: "right",
  },
  {
    target: "gd-analytics",
    title: "Speaking-Time Share & Moderator Rubric",
    description:
      "Spot dominant vs quiet participants instantly and assign objective 1–5 moderator scores saved straight to the database.",
    howItWorks:
      "Click 'Save Moderator Scores' in the header to persist speaking distribution and rubric ratings.",
    placement: "left",
  },
];

export default function GroupDiscussionRoomPage() {
  const params = useParams<{ roomId: string }>();
  const { notify } = useToast();
  const roomId = params?.roomId || "";

  const [title, setTitle] = useState("Group Discussion Room");
  const [topic, setTopic] = useState("");
  const [participants, setParticipants] = useState<GdParticipant[]>([]);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState(900);
  const [newName, setNewName] = useState("");
  const [newCollege, setNewCollege] = useState("");

  useEffect(() => {
    if (!roomId) return;
    fetch(`/api/interviews/${roomId}`)
      .then((r) => r.json())
      .then((j) => {
        if (!j.room) return;
        setTitle(j.room.title);
        setTopic(
          j.room.topic ||
            "How should engineering teams balance developer velocity with AI-generated code verification?"
        );
        setParticipants(j.room.participants || []);
      });
  }, [roomId]);

  useEffect(() => {
    const t = setInterval(() => {
      setRemainingSec((s) => Math.max(0, s - 1));
      if (activeSpeakerId) {
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === activeSpeakerId
              ? { ...p, speakingSec: p.speakingSec + 1 }
              : p
          )
        );
      }
    }, 1000);
    return () => clearInterval(t);
  }, [activeSpeakerId]);

  async function saveGdAnalytics(overrideList?: GdParticipant[]) {
    const list = overrideList ?? participants;
    const res = await fetch(`/api/interviews/${roomId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participants: list }),
    });
    if (res.ok) {
      notify("Moderator scores & speaking analytics saved.");
    }
  }

  function addParticipant(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const next: GdParticipant[] = [
      ...participants,
      {
        id: `p_${Date.now()}`,
        name: newName.trim(),
        college: newCollege.trim() || "Campus Cohort",
        speakingSec: 0,
        score: 4.0,
      },
    ];
    setParticipants(next);
    setNewName("");
    setNewCollege("");
    saveGdAnalytics(next);
  }

  function removeParticipant(id: string) {
    const next = participants.filter((p) => p.id !== id);
    if (activeSpeakerId === id) setActiveSpeakerId(null);
    setParticipants(next);
    saveGdAnalytics(next);
  }

  const totalSpeaking = Math.max(
    1,
    participants.reduce((sum, p) => sum + p.speakingSec, 0)
  );
  const mins = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const secs = String(remainingSec % 60).padStart(2, "0");

  return (
    <div className="flex h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <FeatureTour tourId="gd-room" pageName="Group Discussion" steps={GD_TOUR} />

      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <Link href="/dashboard/interviews" className="shrink-0">
            <CandorLogo size={22} suffix="GD" />
          </Link>
          <span className="text-slate-300">|</span>
          <span className="truncate text-xs font-bold text-[#0F172A]">{title}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <TourTriggerButton tourId="gd-room" label="Tour" compact />
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              notify("GD room invite link copied.");
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </button>
          <span className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono-code text-xs font-semibold tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
            {mins}:{secs}
          </span>
          <button
            onClick={() => saveGdAnalytics()}
            className="rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Save Moderator Scores
          </button>
        </div>
      </header>

      <div className="mx-auto grid min-h-0 w-full max-w-7xl flex-1 grid-cols-1 gap-5 p-6 lg:grid-cols-12">
        {/* Left: Topic + Scrollable Multi-Participant Grid */}
        <div className="flex min-h-0 flex-col space-y-4 lg:col-span-8">
          <div
            data-tour="gd-topic"
            className="shrink-0 rounded-lg border border-blue-200 bg-white p-4"
          >
            <p className="font-mono-code text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
              Group Discussion Topic
            </p>
            <h1 className="mt-1 text-base font-bold text-[#0F172A]">{topic}</h1>
          </div>

          <div
            data-tour="gd-grid"
            className="min-h-0 flex-1 overflow-y-auto pr-1"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {participants.map((p) => {
                const speaking = activeSpeakerId === p.id;
                const pct = Math.round((p.speakingSec / totalSpeaking) * 100);
                return (
                  <div
                    key={p.id}
                    className={`rounded-lg border bg-white p-4 transition-all ${
                      speaking
                        ? "border-[#2563EB] ring-2 ring-blue-100"
                        : "border-[#E2E8F0]"
                    }`}
                  >
                    <div className="relative flex aspect-[16/9] items-center justify-center rounded-md bg-gradient-to-br from-slate-800 to-slate-900 text-white">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-sm font-bold">
                        {p.name
                          .split(" ")
                          .map((x) => x[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      {p.handRaised && (
                        <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Hand className="h-3 w-3" /> Raised Hand
                        </span>
                      )}
                      <button
                        onClick={() => removeParticipant(p.id)}
                        title="Remove participant"
                        className="absolute left-2.5 top-2.5 rounded bg-slate-900/60 p-1 text-slate-300 hover:bg-red-600 hover:text-white"
                      >
                        <UserMinus className="h-3 w-3" />
                      </button>
                      <div className="absolute bottom-2 left-2 right-2 truncate rounded bg-slate-900/80 px-2 py-0.5 text-[11px] font-medium">
                        {p.name} · {p.college || "Candidate"}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <button
                        onClick={() =>
                          setActiveSpeakerId((cur) => (cur === p.id ? null : p.id))
                        }
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium ${
                          speaking
                            ? "border-blue-200 bg-blue-50 text-[#2563EB]"
                            : "border-[#E2E8F0] bg-white text-[#475569]"
                        }`}
                      >
                        <Mic className="h-3.5 w-3.5" />
                        {speaking ? "Speaking..." : "Track Speaking"}
                      </button>

                      <button
                        onClick={() =>
                          setParticipants((prev) =>
                            prev.map((x) =>
                              x.id === p.id ? { ...x, handRaised: !x.handRaised } : x
                            )
                          )
                        }
                        className="inline-flex shrink-0 items-center gap-1 text-xs text-[#64748B] hover:text-[#0F172A]"
                      >
                        <Hand className="h-3.5 w-3.5" />
                        Queue
                      </button>

                      <span className="shrink-0 whitespace-nowrap font-mono-code text-[11px] text-[#64748B] tabular-nums">
                        {Math.floor(p.speakingSec / 60)}m {p.speakingSec % 60}s ({pct}%)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Bounded Scrollable Speaking-Time Analytics + Add Participant */}
        <div
          data-tour="gd-analytics"
          className="flex min-h-0 flex-col rounded-lg border border-[#E2E8F0] bg-white lg:col-span-4"
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-[#E2E8F0] px-5 py-3.5 text-xs font-bold text-[#0F172A]">
            <BarChart3 className="h-4 w-4 text-[#2563EB]" />
            <span>Speaking-Time Distribution &amp; Scoring ({participants.length})</span>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
            {participants.map((p) => {
              const pct = Math.round((p.speakingSec / totalSpeaking) * 100);
              return (
                <div key={p.id} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-[#0F172A]">{p.name}</span>
                    <span className="shrink-0 font-mono-code text-[11px] text-[#64748B] tabular-nums">
                      {pct}% share
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full bg-[#2563EB] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-0.5 text-[11px] text-[#64748B]">
                    <span>Moderator Score (1–5):</span>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      max="5"
                      value={p.score}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setParticipants((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, score: val } : x))
                        );
                      }}
                      className="w-16 rounded border border-[#E2E8F0] px-2 py-0.5 text-right font-mono-code text-xs text-[#0F172A]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={addParticipant}
            className="shrink-0 space-y-2 border-t border-[#E2E8F0] bg-[#F8FAFC] p-4"
          >
            <p className="text-[11px] font-semibold text-[#475569]">Add Candidate to GD Cohort</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Candidate Name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                placeholder="College"
                value={newCollege}
                onChange={(e) => setNewCollege(e.target.value)}
                className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-white py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Participant
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
