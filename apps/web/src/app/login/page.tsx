"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { CandorLogo } from "@/components/CandorLogo";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      router.push("/dashboard/candidates");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoEntry() {
    setError("");
    setDemoLoading(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not launch demo workspace");
        return;
      }
      router.push(data.redirectTo || "/dashboard/candidates");
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-sm rounded-lg border border-[#E2E8F0] bg-white p-7 shadow-xs">
        <Link href="/" className="mb-6 inline-block">
          <CandorLogo size={26} subtitle="Hire with clarity." />
        </Link>

        <h1 className="text-lg font-semibold text-[#0F172A]">Sign in to workspace</h1>
        <p className="mt-1 text-xs text-[#64748B]">
          Access your team&apos;s persistent hiring workspace or explore the live demo.
        </p>

        {/* 1-Click Interactive Demo Entry */}
        <div className="mt-5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#0F172A]">Want to test Candor first?</p>
            <span className="font-mono-code text-[10px] font-medium text-[#64748B]">
              NO SIGNUP
            </span>
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[#475569]">
            Explore pre-seeded candidates, PDF resumes, SQL OAs, and live interview rooms in{" "}
            <strong className="text-[#0F172A]">Acme Engineering</strong>.
          </p>
          <button
            type="button"
            onClick={handleDemoEntry}
            disabled={demoLoading}
            className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5 text-[#2563EB]" />
            {demoLoading ? "Launching demo workspace..." : "Launch Interactive Demo (1-Click)"}
          </button>
          <p className="mt-2 text-center font-mono-code text-[10.5px] text-[#64748B]">
            or sign in with elena@acme.dev / candor123
          </p>
        </div>

        <div className="my-5 flex items-center gap-3 text-[11px] text-[#94A3B8]">
          <span className="h-px flex-1 bg-[#E2E8F0]" />
          <span>TEAM SIGN IN</span>
          <span className="h-px flex-1 bg-[#E2E8F0]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#475569]">Work Email</label>
            <input
              type="email"
              required
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569]">Password</label>
            <input
              type="password"
              required
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-[#2563EB] py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#64748B]">
          New organization?{" "}
          <Link href="/signup" className="font-medium text-[#2563EB] hover:underline">
            Create your own workspace
          </Link>
        </p>
      </div>
    </div>
  );
}
