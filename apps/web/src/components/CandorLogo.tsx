import React from "react";

export function CandorMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Candor Logo Mark"
    >
      {/* Faceted geometric open-C monogram inspired by approved Brand Identity Sheet */}
      <polygon points="18,2 30,9 25,14 18,9.5" fill="#2563EB" />
      <polygon points="18,2 6,9 11,14 18,9.5" fill="#3B82F6" />
      <polygon points="6,9 6,27 11,22 11,14" fill="#1D4ED8" />
      <polygon points="6,27 18,34 18,26.5 11,22" fill="#3B82F6" />
      <polygon points="18,34 30,27 25,22 18,26.5" fill="#2563EB" />
    </svg>
  );
}

export function CandorLogo({
  size = 26,
  subtitle,
  suffix,
}: {
  size?: number;
  subtitle?: string;
  suffix?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <CandorMark size={size} />
      <div className="flex flex-col leading-none">
        <span className="text-[17px] font-bold tracking-tight text-[#0F172A]">
          Candor
          {suffix ? (
            <span className="ml-1 font-semibold text-[#475569]">{suffix}</span>
          ) : null}
        </span>
        {subtitle ? (
          <span className="mt-0.5 text-[11px] font-medium text-[#64748B]">
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}
