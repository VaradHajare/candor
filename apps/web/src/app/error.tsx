"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { CandorLogo } from "@/components/CandorLogo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4">
      <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-8 text-center shadow-xs">
        <div className="mb-5 flex justify-center">
          <CandorLogo size={26} />
        </div>
        <AlertTriangle className="mx-auto h-7 w-7 text-[#F59E0B]" />
        <h1 className="mt-3 text-base font-bold text-[#0F172A]">Something went wrong</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
          {error.message || "An unexpected error occurred while rendering this workspace."}
        </p>
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <button
            onClick={reset}
            className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-md border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
