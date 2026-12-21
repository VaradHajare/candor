"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  Users,
  KanbanSquare,
  ClipboardCheck,
  Video,
  Code2,
  ShieldAlert,
  Settings,
  LogOut,
  HelpCircle,
  RotateCcw,
} from "lucide-react";
import { CandorLogo } from "./CandorLogo";
import { triggerPageTour } from "./FeatureTour";
import { useToast } from "./ToastProvider";

interface UserInfo {
  name: string;
  email: string;
  role: string;
  org?: {
    name: string;
    slug: string;
    planTier: string;
    candidateCredits: number;
    creditsUsed: number;
  };
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/dashboard/candidates", label: "Candidates", icon: Users },
  { href: "/dashboard/pipeline", label: "Pipeline", icon: KanbanSquare },
  { href: "/dashboard/assessments", label: "Assessments", icon: ClipboardCheck },
  { href: "/dashboard/interviews", label: "Interviews & GD", icon: Video },
  { href: "/dashboard/questions", label: "Question Bank", icon: Code2 },
  { href: "/dashboard/proctor", label: "Proctor Center", icon: ShieldAlert },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [checking, setChecking] = useState(true);
  const [resettingDemo, setResettingDemo] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (!data.user) {
          router.replace("/login");
        } else {
          setUser(data.user);
        }
      })
      .finally(() => setChecking(false));
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth/me", { method: "DELETE" });
    router.push("/login");
  }

  async function handleResetDemo() {
    setResettingDemo(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Unable to reset demo workspace", "error");
        return;
      }
      notify("Demo workspace restored to clean baseline.");
      window.location.reload();
    } finally {
      setResettingDemo(false);
    }
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Loading Candor workspace...
      </div>
    );
  }

  const isDemoWorkspace = user?.org?.slug === "acme-engineering";

  return (
    <div className="flex min-h-screen bg-white text-[#0F172A]">
      {/* Crisp Light Enterprise Sidebar (232px) matching Recruiter Dashboard V2 */}
      <aside className="sticky top-0 flex h-screen w-[232px] shrink-0 flex-col border-r border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="flex h-14 items-center border-b border-[#E2E8F0] px-5">
          <Link href="/">
            <CandorLogo size={24} />
          </Link>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-2.5 rounded-md px-3 py-2 text-[13.5px] font-medium transition-colors ${
                  active
                    ? "border border-[#E2E8F0] bg-white text-[#2563EB] shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    : "border border-transparent text-[#475569] hover:bg-slate-100/80 hover:text-[#0F172A]"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#2563EB]" />
                )}
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#E2E8F0] p-3 space-y-2">
          <button
            type="button"
            onClick={() => triggerPageTour()}
            className="flex w-full items-center gap-2.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-medium text-[#2563EB] transition-colors hover:border-blue-300 hover:bg-blue-50/50"
          >
            <HelpCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>Interactive Feature Tour</span>
          </button>

          {user?.org && (
            <div className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B]">
                <span className="truncate">{user.org.name}</span>
                <span className="font-mono-code text-[10px] font-semibold text-[#2563EB]">
                  {isDemoWorkspace ? "DEMO" : user.org.planTier}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-[#2563EB]"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (user.org.creditsUsed /
                          Math.max(1, user.org.candidateCredits)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
              <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                {user.org.creditsUsed} / {user.org.candidateCredits} credits used
              </p>
            </div>
          )}

          <Link
            href="/dashboard/settings"
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-[13.5px] font-medium transition-colors ${
              pathname.startsWith("/dashboard/settings")
                ? "border border-[#E2E8F0] bg-white text-[#2563EB]"
                : "text-[#475569] hover:bg-slate-100/80 hover:text-[#0F172A]"
            }`}
          >
            <Settings className="h-4 w-4" strokeWidth={1.75} />
            <span>Billing & Settings</span>
          </Link>

          <div className="flex items-center justify-between px-3 pt-1">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#0F172A]">
                {user?.name}
              </p>
              <p className="truncate text-[11px] text-[#64748B]">{user?.role}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded p-1.5 text-[#64748B] hover:bg-slate-200/60 hover:text-[#0F172A]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 bg-white">
        {isDemoWorkspace && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-8 py-2 text-xs">
            <div className="flex items-center gap-2 text-[#475569]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" />
              <span>
                <strong className="font-semibold text-[#0F172A]">Interactive Demo Mode</strong>{" "}
                (Acme Engineering) — Shared sandbox persisted in PostgreSQL.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resettingDemo}
                className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#475569] hover:border-slate-300 hover:text-[#0F172A] disabled:opacity-60"
              >
                <RotateCcw className="h-3 w-3" />
                {resettingDemo ? "Resetting..." : "Reset Demo"}
              </button>
              <Link
                href="/signup"
                className="text-[11.5px] font-semibold text-[#2563EB] hover:underline"
              >
                Create your own workspace →
              </Link>
            </div>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
