"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Video, Users, ExternalLink, Copy, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FeatureTour, TourStep, TourTriggerButton } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

interface RoomItem {
  id: string;
  type: "TECH" | "GD" | "HR" | "SYSTEM_DESIGN";
  title: string;
  topic: string | null;
  status: string;
  activeLanguage: string;
  application?: {
    candidate: { name: string; college: string | null; cgpa: number | null };
  } | null;
  _count: { integrityEvents: number; scorecards: number };
}

const INTERVIEWS_TOUR: TourStep[] = [
  {
    target: "int-launch-btn",
    title: "Launch Tech, GD, or HR Video Rooms",
    description:
      "Spin up an instant WebRTC video room with synced Monaco Code/SQL IDE, Whiteboard, or a multi-participant Group Discussion room.",
    howItWorks:
      "Share the room URL directly with candidates; they join in-browser while interviewers get a private AI Co-Pilot, Resume, and Scorecard sidebar.",
    placement: "bottom",
  },
  {
    target: "int-room-list",
    title: "Live & Scheduled Sessions",
    description:
      "Copy candidate invite links, jump directly into active rooms, or clean up completed sessions.",
    howItWorks:
      "Every room persists shared code, integrity signals, and interviewer scorecards cleanly to your organization workspace.",
    placement: "top",
  },
];

export default function InterviewsPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [type, setType] = useState<"TECH" | "GD" | "HR">("TECH");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [activeLanguage, setActiveLanguage] = useState("python");

  async function load() {
    const res = await fetch("/api/interviews");
    if (res.ok) {
      const j = await res.json();
      setRooms(j.rooms || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createRoom(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/interviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        title,
        topic: type === "GD" ? topic : undefined,
        activeLanguage,
        participants:
          type === "GD"
            ? [
                { id: "c1", name: "Aarav Sharma", college: "IIT Delhi" },
                { id: "c2", name: "Priya Nair", college: "NIT Trichy" },
                { id: "c3", name: "Ananya Iyer", college: "IIIT Hyderabad" },
                { id: "c4", name: "Sneha Kulkarni", college: "COEP" },
              ]
            : [],
      }),
    });
    if (res.ok) {
      const { room } = await res.json();
      setShowNew(false);
      notify("Live room created. Joining now.");
      router.push(type === "GD" ? `/gd/${room.id}` : `/interview/${room.id}`);
    }
  }

  async function deleteRoom(r: RoomItem) {
    if (!confirm(`Delete room "${r.title}"?`)) return;
    const res = await fetch(`/api/interviews?id=${encodeURIComponent(r.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify(`Removed room "${r.title}".`, "info");
      load();
    }
  }

  function copyJoinUrl(href: string) {
    navigator.clipboard.writeText(`${window.location.origin}${href}`);
    notify("Room invite link copied to clipboard.");
  }

  return (
    <AppShell>
      <FeatureTour tourId="interviews" pageName="Interviews & GD" steps={INTERVIEWS_TOUR} />

      <div className="border-b border-[#E2E8F0] px-7 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">
              WebRTC Video · Live Collaborative IDE · Group Discussions
            </p>
            <h1 className="mt-0.5 text-lg font-bold text-[#0F172A]">
              Live Interviews &amp; GD Rooms
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <TourTriggerButton tourId="interviews" compact />
            <button
              data-tour="int-launch-btn"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Launch Room
            </button>
          </div>
        </div>
      </div>

      <div className="p-7">
        <div
          data-tour="int-room-list"
          className="max-h-[calc(100vh-170px)] divide-y divide-[#E2E8F0] overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white"
        >
          {rooms.map((r) => {
            const href = r.type === "GD" ? `/gd/${r.id}` : `/interview/${r.id}`;
            return (
              <div
                key={r.id}
                className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/50"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#2563EB]">
                    {r.type === "GD" ? (
                      <Users className="h-4 w-4" />
                    ) : (
                      <Video className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={href}
                        className="truncate text-sm font-semibold text-[#0F172A] hover:text-[#2563EB]"
                        title={r.title}
                      >
                        {r.title}
                      </Link>
                      <span className="shrink-0 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono-code text-[10px] text-[#475569]">
                        {r.type}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-medium ${
                          r.status === "LIVE" ? "text-[#047857]" : "text-[#64748B]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            r.status === "LIVE" ? "bg-[#10B981]" : "bg-slate-400"
                          }`}
                        />
                        {r.status}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#64748B]">
                      {r.topic
                        ? `Topic: ${r.topic}`
                        : r.application
                          ? `${r.application.candidate.name} · ${r.application.candidate.college || "Candidate"}`
                          : `Default Mode: ${r.activeLanguage.toUpperCase()}`}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    onClick={() => copyJoinUrl(href)}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </button>
                  <Link
                    href={href}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Join Room <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    onClick={() => deleteRoom(r)}
                    title="Delete room"
                    className="rounded-md border border-[#E2E8F0] bg-white p-1.5 text-[#94A3B8] hover:border-red-200 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {rooms.length === 0 && (
            <p className="p-8 text-center text-xs text-[#64748B]">
              No rooms created yet. Click &ldquo;Launch Room&rdquo; to start.
            </p>
          )}
        </div>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Launch Interview / GD Room
            </h2>
            <form onSubmit={createRoom} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#475569]">Round Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as "TECH" | "GD" | "HR")}
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
                >
                  <option value="TECH">Technical Coding / SQL Round</option>
                  <option value="GD">Group Discussion (Multi-Participant GD)</option>
                  <option value="HR">HR / Behavioral Round</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Room Title *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    type === "GD"
                      ? "Campus GD (Cohort B, 2027)"
                      : "Technical Round 1 (SQL & Systems)"
                  }
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              {type === "GD" ? (
                <div>
                  <label className="block text-xs font-medium text-[#475569]">
                    Discussion Topic
                  </label>
                  <textarea
                    rows={2}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Should autonomous AI code reviewers merge directly to production?"
                    className="mt-1 w-full rounded-md border border-[#E2E8F0] p-2.5 text-sm"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#475569]">
                    Default IDE Mode
                  </label>
                  <select
                    value={activeLanguage}
                    onChange={(e) => setActiveLanguage(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
                  >
                    <option value="python">Python 3</option>
                    <option value="sql">PostgreSQL / SQL Sandbox</option>
                    <option value="javascript">JavaScript</option>
                  </select>
                </div>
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
                  Create &amp; Enter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
