"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Play, Terminal, Video, Database, ShieldCheck } from "lucide-react";
import { CandorLogo } from "@/components/CandorLogo";
import { FeatureTour, TourStep, TourTriggerButton } from "@/components/FeatureTour";
import { getPlanById } from "@/lib/billing";

const LANDING_TOUR: TourStep[] = [
  {
    target: "hero-workspace",
    title: "Live Collaborative IDE + Integrity Engine",
    description:
      "Candor combines a VS Code-grade editor, live candidate video, behavioral integrity signals, and AI verification prompts in one tab.",
    howItWorks:
      "Click 'Open Room →' inside this preview or 'Interactive demo' to test live Python & SQL execution, Yjs syncing, and AI Co-Pilot prompts.",
    placement: "left",
  },
  {
    target: "workflow-bento",
    title: "Replaces 4 Fragmented Hiring Tools",
    description:
      "One platform handles campus application forms & resumes, timed DSA + SQL OAs, Group Discussions & live interviews, and code playback.",
    howItWorks:
      "Each card links directly to a live interactive workspace seeded with sample candidates, SQL schemas, and resume PDFs.",
    placement: "top",
  },
  {
    target: "pricing-band",
    title: "Transparent Subscription Tiers",
    description:
      "Choose Monthly or Annual billing with clear candidate credit allocations from early-stage startups to 1,000+ concurrent campus drives.",
    howItWorks:
      "Sign up on any tier to get an instant multi-tenant workspace with RBAC, ATS webhooks, and audit logs.",
    placement: "top",
  },
];

export default function LandingPage() {
  const [annual, setAnnual] = useState(false);
  const starterPlan = getPlanById("STARTER");
  const growthPlan = getPlanById("GROWTH");

  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      <FeatureTour tourId="landing" pageName="Product Tour" steps={LANDING_TOUR} autoStart={false} />
      {/* Top Navigation Bar (crisp 1px bottom hairline) */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/">
            <CandorLogo size={26} />
          </Link>

          <nav className="hidden items-center gap-8 text-[13.5px] font-medium text-[#475569] md:flex">
            <a href="#workflow" className="hover:text-[#0F172A]">
              Platform
            </a>
            <Link href="/oa/demo-aarav-oa-token" className="hover:text-[#0F172A]">
              SQL & Coding OA
            </Link>
            <Link href="/interview/demo-tech-round-2" className="hover:text-[#0F172A]">
              Live Interviews
            </Link>
            <Link
              href="/apply/acme-engineering/campus-swe-data-2027"
              className="hover:text-[#0F172A]"
            >
              Campus Intake
            </Link>
            <a href="#pricing" className="hover:text-[#0F172A]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <TourTriggerButton tourId="landing" label="Take Tour" compact />
            <Link
              href="/login"
              className="text-[13.5px] font-medium text-[#475569] hover:text-[#0F172A]"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-md bg-[#2563EB] px-4 py-2 text-[13.5px] font-medium text-white shadow-xs transition-colors hover:bg-blue-700"
            >
              Start free trial
            </Link>
          </div>
        </div>
      </header>

      {/* Flagship Asymmetric 2-Column Hero matching Landing Page V3 */}
      <section className="border-b border-[#E2E8F0]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:py-20">
          {/* Left Copy */}
          <div className="lg:col-span-5">
            <p className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
              End-to-End Technical Hiring &amp; Integrity
            </p>
            <h1 className="mt-4 text-4xl font-bold tracking-[-0.03em] text-[#0F172A] sm:text-[46px] sm:leading-[1.08]">
              Hire engineers you can actually verify.
            </h1>
            <p className="mt-5 text-[15.5px] leading-relaxed text-[#475569]">
              Replace fragmented forms, coding tests, video calls, and spreadsheets with one
              cheat-proof platform, from campus intake and SQL/DSA assessments to live
              collaborative interviews.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
              >
                <span>Start free trial</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="/api/auth/demo"
                className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
              >
                <span>Interactive demo</span>
              </a>
            </div>

            <div className="mt-6 border-t border-[#E2E8F0] pt-4 text-[12px] text-[#64748B]">
              <span className="font-medium text-[#475569]">Replaces:</span> Google Forms · Coding
              OAs · Video Meetings · Live IDEs
            </div>
          </div>

          {/* Right Full-Fidelity Live Workspace Preview */}
          <div data-tour="hero-workspace" className="lg:col-span-7">
            <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                  <Terminal className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Technical Round (Python &amp; SQL)</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#047857]">
                  <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                  <span className="tabular-nums">Integrity: 98/100 Clear</span>
                </div>
              </div>

              <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] sm:grid-cols-12 sm:divide-x sm:divide-y-0">
                {/* Code Preview */}
                <div className="flex flex-col justify-between sm:col-span-7">
                  <pre className="font-mono-code overflow-x-auto bg-white p-4 text-[12px] leading-6 text-[#0F172A]">
                    <code>{`1  import heapq
2  from collections import Counter
3
4  def top_k_events(events, k):
5      freq = Counter(events)
6      heap = []
7      for eid, count in freq.items():
8          heapq.heappush(heap, (count, eid))
9          if len(heap) > k:
10             heapq.heappop(heap)
11     return sorted(e for _, e in heap)`}</code>
                  </pre>
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#047857]">
                      <Check className="h-3.5 w-3.5" />
                      6/6 Hidden Tests Passed · 18ms
                    </span>
                    <Link
                      href="/interview/demo-tech-round-2"
                      className="font-medium text-[#2563EB] hover:underline"
                    >
                      Open Room →
                    </Link>
                  </div>
                </div>

                {/* Video + Live Integrity & AI Co-Pilot Panel */}
                <div className="flex flex-col justify-between bg-[#F8FAFC] p-3.5 sm:col-span-5">
                  <div className="rounded-md border border-[#E2E8F0] bg-[#0F172A] p-3 text-white">
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>Aarav Sharma · Candidate</span>
                      <span className="inline-flex items-center gap-1 text-[#10B981]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                        LIVE
                      </span>
                    </div>
                    <div className="mt-4 flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2563EB] text-xs font-semibold">
                        AS
                      </div>
                      <div className="text-[11px] leading-tight text-slate-300">
                        <p className="font-medium text-white">IIT Delhi · B.Tech CSE</p>
                        <p>CGPA 8.90 · Resume attached</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Live Integrity &amp; AI Co-Pilot
                    </p>
                    <div className="rounded border border-[#E2E8F0] bg-white px-2.5 py-2 text-[11.5px] text-[#0F172A]">
                      <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                      Natural typing cadence · 0 paste bursts
                    </div>
                    <div className="rounded border border-blue-200 bg-blue-50/50 px-2.5 py-2 text-[11.5px] text-[#0F172A]">
                      <span className="font-semibold text-[#2563EB]">AI Prompt: </span>
                      &ldquo;Ask why a min-heap beats sorting when k approaches n.&rdquo;
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Flagship End-to-End Pipeline + 2x2 Architectural Bento Grid */}
      <section id="workflow" className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              One platform for every round. Zero blind spots.
            </h2>
            <p className="mt-2 text-[15px] text-[#475569]">
              Standardize campus intake, technical screening, group discussions, and live
              interviews on a single auditable system.
            </p>
          </div>

          {/* 4-Step Pipeline Indicator */}
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-md border border-[#E2E8F0] bg-white px-5 py-3 text-xs font-medium text-[#475569]">
            <span>
              <strong className="font-mono-code mr-1.5 text-[#2563EB]">01</strong>
              Intake &amp; Resumes
            </span>
            <span className="text-slate-300">→</span>
            <span>
              <strong className="font-mono-code mr-1.5 text-[#2563EB]">02</strong>
              Timed DSA &amp; SQL OA
            </span>
            <span className="text-slate-300">→</span>
            <span>
              <strong className="font-mono-code mr-1.5 text-[#2563EB]">03</strong>
              GD &amp; Live IDE Rounds
            </span>
            <span className="text-slate-300">→</span>
            <span>
              <strong className="font-mono-code mr-1.5 text-[#2563EB]">04</strong>
              Verified Scorecard
            </span>
          </div>

          {/* 2x2 Architectural Bento Grid */}
          <div data-tour="workflow-bento" className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Card 1: Intake & Resumes */}
            <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6">
              <div>
                <h3 className="text-base font-semibold text-[#0F172A]">
                  Structured Intake &amp; Resume Screening
                </h3>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Replace messy Google Forms and Drive folders. Capture CGPA, graduation year,
                  backlogs, skills, and verified PDF/DOCX resumes with automatic eligibility
                  cutoffs and CSV import.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[#0F172A]">Aarav Sharma</p>
                  <p className="text-[#64748B]">IIT Delhi · 8.90 CGPA · Resume.pdf</p>
                </div>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#047857]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Eligible
                </span>
              </div>
              <Link
                href="/apply/acme-engineering/campus-swe-data-2027"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
              >
                Try live Student Application Form →
              </Link>
            </div>

            {/* Card 2: Sandboxed DSA & SQL */}
            <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6">
              <div>
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[#2563EB]" />
                  <h3 className="text-base font-semibold text-[#0F172A]">
                    Sandboxed DSA &amp; SQL Compiler
                  </h3>
                </div>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Execute Python, JavaScript, TypeScript, C++, Java, Go, and live SQL queries in
                  isolated sandboxes with interactive schema tables and hidden test suites.
                </p>
              </div>
              <div className="mt-5 overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-xs">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3 py-1.5 font-mono-code">
                  <span className="font-semibold text-[#0F172A]">Table: employees</span>
                  <span className="text-[#047857]">14ms · Passed</span>
                </div>
                <div className="grid grid-cols-3 px-3 py-1.5 font-mono-code text-[11px] text-[#475569]">
                  <span>id · INT PK</span>
                  <span>dept_id · FK</span>
                  <span>salary · INT</span>
                </div>
              </div>
              <Link
                href="/oa/demo-aarav-oa-token"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
              >
                Launch Timed DSA &amp; SQL Assessment →
              </Link>
            </div>

            {/* Card 3: Built-In Video, GD & Live IDE */}
            <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6">
              <div>
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-[#2563EB]" />
                  <h3 className="text-base font-semibold text-[#0F172A]">
                    Built-In Video, GD &amp; Collaborative IDE
                  </h3>
                </div>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Conduct Group Discussions, technical coding, SQL, whiteboard, and HR rounds in
                  one tab, with Yjs live editing, speaking-time analytics, and side-by-side resumes.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F172A] text-[10px] font-semibold text-white">
                    ER
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-semibold text-white">
                    AS
                  </span>
                  <span className="text-[#475569]">Yjs CRDT Sync Active</span>
                </div>
                <span className="font-mono-code rounded bg-blue-50 px-2 py-0.5 text-[11px] text-[#2563EB]">
                  Aarav typing...
                </span>
              </div>
              <Link
                href="/interview/demo-tech-round-2"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
              >
                Enter Live Interview Room →
              </Link>
            </div>

            {/* Card 4: Behavioral Integrity & AI Co-Pilot */}
            <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                  <h3 className="text-base font-semibold text-[#0F172A]">
                    Behavioral Integrity &amp; AI Co-Pilot
                  </h3>
                </div>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Flag copy-paste bursts, tab switches, and unauthorized overlays with full
                  keystroke playback, plus live AI follow-up questions that catch second-screen
                  fakers.
                </p>
              </div>
              <div className="mt-5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-[11px] font-mono-code text-[#64748B]">
                  <Play className="h-3 w-3 text-[#0F172A]" />
                  <span>00:00</span>
                  <div className="relative h-1.5 flex-1 rounded-full bg-slate-200">
                    <div className="h-full w-4/5 rounded-full bg-[#2563EB]" />
                    <span className="absolute left-1/3 top-1/2 h-2.5 w-1 -translate-y-1/2 rounded bg-[#10B981]" />
                    <span className="absolute left-2/3 top-1/2 h-2.5 w-1 -translate-y-1/2 rounded bg-[#F59E0B]" />
                  </div>
                  <span>42:15</span>
                </div>
              </div>
              <Link
                href="/dashboard/proctor"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
              >
                View Live Proctor Command Center →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Enterprise Subscription Pricing Band */}
      <section id="pricing" data-tour="pricing-band" className="py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                Transparent pricing that scales with your hiring
              </h2>
              <p className="mt-2.5 text-sm text-[#475569]">
                Simple, predictable subscription plans for startups, engineering orgs, and campus
                placement drives.
              </p>

              <div className="mt-6 inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setAnnual(false)}
                  className={`rounded px-3 py-1.5 transition-colors ${
                    !annual
                      ? "bg-white text-[#0F172A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setAnnual(true)}
                  className={`rounded px-3 py-1.5 transition-colors ${
                    annual
                      ? "bg-white text-[#0F172A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  Annual (Save 20%)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 lg:col-span-9">
              {/* Starter */}
              <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">Starter</p>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-3xl font-bold tracking-tight tabular-nums">
                      ${annual ? starterPlan.annualPriceUsd : starterPlan.monthlyPriceUsd}
                    </span>
                    <span className="text-xs text-[#64748B]">/ month</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#64748B]">
                    For early-stage engineering teams
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#E2E8F0] pt-4 text-[13px] text-[#475569]">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Up to 50 candidates / mo
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      DSA, SQL &amp; MCQ assessments
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Live IDE &amp; WebRTC interviews
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Standard integrity signals
                    </li>
                  </ul>
                </div>
                <Link
                  href="/signup?plan=STARTER"
                  className="mt-6 block w-full rounded-md border border-[#E2E8F0] bg-white py-2 text-center text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  Get started
                </Link>
              </div>

              {/* Growth (2px Cobalt top edge + quiet in-header RECOMMENDED) */}
              <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] border-t-2 border-t-[#2563EB] bg-white p-6 shadow-xs">
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#0F172A]">Growth</p>
                    <span className="font-mono-code text-[10px] font-semibold tracking-wider text-[#2563EB]">
                      RECOMMENDED
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-3xl font-bold tracking-tight tabular-nums">
                      ${annual ? growthPlan.annualPriceUsd : growthPlan.monthlyPriceUsd}
                    </span>
                    <span className="text-xs text-[#64748B]">/ month</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#64748B]">
                    For growing teams &amp; campus drives
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#E2E8F0] pt-4 text-[13px] text-[#475569]">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Up to 250 candidates / mo
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Full Code &amp; SQL Playback + AI Co-Pilot
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Campus Intake Forms &amp; Resume Vault
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Group Discussion (GD) rooms
                    </li>
                  </ul>
                </div>
                <Link
                  href="/signup?plan=GROWTH"
                  className="mt-6 block w-full rounded-md bg-[#2563EB] py-2 text-center text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Start 14-day trial
                </Link>
              </div>

              {/* Enterprise */}
              <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">Enterprise</p>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-3xl font-bold tracking-tight">Custom</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#64748B]">
                    For high-stakes &amp; large-scale hiring
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#E2E8F0] pt-4 text-[13px] text-[#475569]">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      1,000+ concurrent campus exams
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Tauri OS-Level Lockdown Client
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      SAML / OIDC SSO &amp; ATS webhooks
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Custom GDPR retention &amp; SLA
                    </li>
                  </ul>
                </div>
                <Link
                  href="/signup?plan=ENTERPRISE"
                  className="mt-6 block w-full rounded-md border border-[#E2E8F0] bg-white py-2 text-center text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  Contact sales
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#64748B]">
          <CandorLogo size={20} subtitle="Hire with clarity." />
          <p>© {new Date().getFullYear()} Candor Inc. Built for honest technical hiring.</p>
        </div>
      </footer>
    </div>
  );
}
