import React from "react";
import Link from "next/link";
import { CandorLogo } from "@/components/CandorLogo";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4">
      <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-8 text-center shadow-xs">
        <div className="mb-5 flex justify-center">
          <CandorLogo size={26} />
        </div>
        <p className="font-mono-code text-xs font-semibold text-[#2563EB]">404 · NOT FOUND</p>
        <h1 className="mt-2 text-lg font-bold text-[#0F172A]">
          This Candor link does not exist
        </h1>
        <p className="mt-1.5 text-xs text-[#64748B]">
          The hiring drive, assessment link, or interview room may have expired or been moved.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <Link
            href="/dashboard/candidates"
            className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Open Dashboard
          </Link>
          <Link
            href="/"
            className="rounded-md border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
