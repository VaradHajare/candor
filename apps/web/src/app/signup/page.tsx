"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CandorLogo } from "@/components/CandorLogo";
import { PLANS } from "@/lib/billing";

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialPlan = params.get("plan") || "GROWTH";

  const [name, setName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [planTier, setPlanTier] = useState(initialPlan);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, orgName, email, password, planTier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create workspace");
        return;
      }
      router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-7 shadow-xs">
      <Link href="/" className="mb-6 inline-block">
        <CandorLogo size={26} subtitle="Hire with clarity." />
      </Link>

      <h1 className="text-lg font-semibold text-[#0F172A]">Create your Candor workspace</h1>
      <p className="mt-1 text-xs text-[#64748B]">
        Start running verified SQL/DSA assessments and live interviews in minutes.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <div>
          <label className="block text-xs font-medium text-[#475569]">Full Name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Elena Rostova"
            className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569]">
            Company / University Name
          </label>
          <input
            required
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder="Acme Engineering"
            className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569]">Work Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569]">Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569]">Plan Tier</label>
          <select
            value={planTier}
            onChange={(e) => setPlanTier(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
          >
            {PLANS.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name}:{" "}
                {plan.monthlyPriceUsd === null
                  ? `Custom (${plan.monthlyCredits.toLocaleString()}+ credits)`
                  : `$${plan.monthlyPriceUsd}/mo (${plan.monthlyCredits} candidates)`}
              </option>
            ))}
          </select>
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
          {loading ? "Creating workspace..." : "Create Workspace"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#64748B]">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-[#2563EB] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <Suspense fallback={<div className="text-sm text-[#64748B]">Loading...</div>}>
        <SignupForm />
      </Suspense>
    </div>
  );
}
