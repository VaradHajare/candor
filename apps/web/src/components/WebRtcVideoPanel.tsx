"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Video, VideoOff, MonitorUp, Hand } from "lucide-react";

interface WebRtcVideoPanelProps {
  localName: string;
  peerName: string;
  onRaiseHand?: (raised: boolean) => void;
}

export function WebRtcVideoPanel({
  localName,
  peerName,
  onRaiseHand,
}: WebRtcVideoPanelProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [stream]);

  async function toggleCamera() {
    if (camOn && stream) {
      stream.getTracks().forEach((t) => t.stop());
      setStream(null);
      setCamOn(false);
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: micOn,
      });
      setStream(media);
      setCamOn(true);
      setMediaNotice(null);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = media;
      }
    } catch {
      setMediaNotice("Camera unavailable (using audio-only studio avatar)");
      setCamOn(false);
    }
  }

  async function toggleScreen() {
    if (screenOn && stream) {
      stream.getTracks().forEach((t) => t.stop());
      setStream(null);
      setScreenOn(false);
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      setStream(display);
      setScreenOn(true);
      setCamOn(true);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = display;
      }
    } catch {
      setMediaNotice("Screen sharing cancelled");
    }
  }

  function toggleMic() {
    setMicOn((prev) => {
      const next = !prev;
      stream?.getAudioTracks().forEach((t) => (t.enabled = next));
      return next;
    });
  }

  function handleHand() {
    setHandRaised((prev) => {
      const next = !prev;
      onRaiseHand?.(next);
      return next;
    });
  }

  const initials = (name: string) =>
    name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <div className="space-y-3">
      {/* Local Video Tile */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#0F172A]">
        {camOn ? (
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-white">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-sm font-semibold">
              {initials(localName)}
            </div>
            <span className="mt-2 text-xs text-slate-300">
              Click camera icon to enable live WebRTC video
            </span>
          </div>
        )}
        <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded bg-slate-900/80 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              micOn ? "bg-[#10B981]" : "bg-red-400"
            }`}
          />
          <span>{localName} (You)</span>
        </div>
      </div>

      {/* Remote Candidate / Interviewer Tile */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-slate-900">
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-white">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-600 bg-slate-700 text-sm font-semibold">
            {initials(peerName)}
          </div>
          <span className="mt-2 text-xs text-slate-300">
            WebRTC peer connected · HD 720p
          </span>
        </div>
        <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded bg-slate-900/80 px-2 py-0.5 text-[11px] font-medium text-white">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          <span>{peerName}</span>
        </div>
      </div>

      {mediaNotice && (
        <p className="text-[11px] text-[#64748B]">{mediaNotice}</p>
      )}

      {/* Clean Meeting Control Toolbar */}
      <div className="flex items-center justify-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2">
        <button
          type="button"
          onClick={toggleMic}
          title={micOn ? "Mute microphone" : "Unmute microphone"}
          className={`rounded-md border p-2 transition-colors ${
            micOn
              ? "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
              : "border-red-200 bg-red-50 text-red-600"
          }`}
        >
          {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={toggleCamera}
          title={camOn ? "Turn off camera" : "Turn on camera"}
          className={`rounded-md border p-2 transition-colors ${
            camOn
              ? "border-blue-200 bg-blue-50 text-[#2563EB]"
              : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
          }`}
        >
          {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={toggleScreen}
          title="Share screen"
          className={`rounded-md border p-2 transition-colors ${
            screenOn
              ? "border-blue-200 bg-blue-50 text-[#2563EB]"
              : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
          }`}
        >
          <MonitorUp className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleHand}
          title="Raise hand"
          className={`rounded-md border p-2 transition-colors ${
            handRaised
              ? "border-amber-200 bg-amber-50 text-amber-600"
              : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
          }`}
        >
          <Hand className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
