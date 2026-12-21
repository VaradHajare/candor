"use client";

import React, { useEffect, useState } from "react";
import { Play, Pause } from "lucide-react";

export interface ReplaySnapshot {
  id: string;
  language: string;
  code: string;
  elapsedSec: number;
  eventLabel?: string | null;
}

export interface ReplayFlag {
  id: string;
  type: string;
  severity: string;
  summary: string;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function CodePlaybackPlayer({
  snapshots,
  flags = [],
  compact = false,
}: {
  snapshots: ReplaySnapshot[];
  flags?: ReplayFlag[];
  compact?: boolean;
}) {
  const [index, setIndex] = useState(Math.max(0, snapshots.length - 1));
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setIndex(Math.max(0, snapshots.length - 1));
    setPlaying(false);
  }, [snapshots]);

  useEffect(() => {
    if (!playing || snapshots.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => {
        if (prev >= snapshots.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1100);
    return () => clearInterval(timer);
  }, [playing, snapshots.length]);

  if (snapshots.length === 0) {
    return (
      <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
        No code playback snapshots recorded yet.
      </div>
    );
  }

  const current = snapshots[Math.min(index, snapshots.length - 1)];
  const maxSec = snapshots[snapshots.length - 1]?.elapsedSec || 0;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            if (!playing && index >= snapshots.length - 1) setIndex(0);
            setPlaying((p) => !p);
          }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
          title={playing ? "Pause playback" : "Play code history"}
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <span className="font-mono-code text-[11px] text-[#64748B] tabular-nums">
          {formatSec(current.elapsedSec)}
        </span>

        <input
          type="range"
          min={0}
          max={Math.max(0, snapshots.length - 1)}
          value={index}
          onChange={(e) => {
            setPlaying(false);
            setIndex(Number(e.target.value));
          }}
          className="h-1.5 flex-1 cursor-pointer accent-[#2563EB]"
        />

        <span className="font-mono-code text-[11px] text-[#64748B] tabular-nums">
          {formatSec(maxSec)}
        </span>
      </div>

      {/* Milestone ticks */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {snapshots.map((snap, i) => (
          <button
            key={snap.id}
            type="button"
            onClick={() => {
              setPlaying(false);
              setIndex(i);
            }}
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors ${
              i === index
                ? "bg-blue-50 font-medium text-[#2563EB]"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            <span>{snap.eventLabel || `Frame ${i + 1}`}</span>
          </button>
        ))}
        {flags.map((f) => (
          <span
            key={f.id}
            className="inline-flex items-center gap-1 text-[#B45309]"
            title={f.summary}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
            <span>{f.type.replace("_", " ").toLowerCase()}</span>
          </span>
        ))}
      </div>

      {!compact && (
        <pre className="font-mono-code max-h-56 overflow-auto rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12px] leading-relaxed text-[#0F172A]">
          {current.code}
        </pre>
      )}
    </div>
  );
}
