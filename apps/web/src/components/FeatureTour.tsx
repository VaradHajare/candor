"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { X, ChevronLeft, ChevronRight, HelpCircle, Lightbulb } from "lucide-react";

export interface TourStep {
  /** Matches `data-tour="<target>"` on the target DOM element. */
  target: string;
  title: string;
  description: string;
  howItWorks: string;
  placement?: "top" | "bottom" | "left" | "right";
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const TOUR_EVENT = "candor:start-tour";

export function triggerPageTour(tourId?: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(TOUR_EVENT, { detail: { tourId } }));
  }
}

export function TourTriggerButton({
  tourId,
  label = "Guided Tour",
  compact = false,
}: {
  tourId?: string;
  label?: string;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => triggerPageTour(tourId)}
      className={`inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white font-medium text-[#475569] transition-colors hover:border-blue-300 hover:bg-blue-50/40 hover:text-[#2563EB] ${
        compact ? "px-2.5 py-1 text-[11.5px]" : "px-3 py-1.5 text-xs"
      }`}
      title="Launch interactive feature walkthrough for this screen"
    >
      <HelpCircle className="h-3.5 w-3.5 text-[#2563EB]" />
      <span>{label}</span>
    </button>
  );
}

/**
 * Interactive Spotlight Tutorial Engine.
 * Highlights real DOM elements via `[data-tour="..."]`, scrolls them into view,
 * draws a crisp cobalt spotlight frame, and anchors a directional pointer popup
 * explaining the feature and how it works.
 */
export function FeatureTour({
  tourId,
  pageName,
  steps,
  autoStart = true,
}: {
  tourId: string;
  pageName: string;
  steps: TourStep[];
  autoStart?: boolean;
}) {
  const storageKey = `candor_tour_done_v1_${tourId}`;
  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });
  const [measuredH, setMeasuredH] = useState(290);
  const popupRef = useRef<HTMLDivElement | null>(null);

  const findVisibleSteps = useCallback(() => {
    if (typeof document === "undefined") return steps;
    const matched = steps.filter((s) =>
      Boolean(document.querySelector(`[data-tour="${s.target}"]`))
    );
    return matched.length > 0 ? matched : steps;
  }, [steps]);

  const [activeSteps, setActiveSteps] = useState<TourStep[]>(steps);

  // Auto-start once per page after initial render settles
  useEffect(() => {
    if (!autoStart) return;
    try {
      if (localStorage.getItem(storageKey) === "1") return;
    } catch {
      return;
    }
    const t = setTimeout(() => {
      const avail = findVisibleSteps();
      if (avail.length > 0 && document.querySelector(`[data-tour="${avail[0].target}"]`)) {
        setActiveSteps(avail);
        setStepIdx(0);
        setOpen(true);
      }
    }, 650);
    return () => clearTimeout(t);
  }, [autoStart, storageKey, findVisibleSteps]);

  // Listen for manual "? Guided Tour" button triggers
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tourId?: string }>).detail;
      if (detail?.tourId && detail.tourId !== tourId) return;
      const avail = findVisibleSteps();
      if (avail.length === 0) return;
      setActiveSteps(avail);
      setStepIdx(0);
      setOpen(true);
    };
    window.addEventListener(TOUR_EVENT, handler);
    return () => window.removeEventListener(TOUR_EVENT, handler);
  }, [tourId, findVisibleSteps]);

  const currentStep = activeSteps[Math.min(stepIdx, activeSteps.length - 1)];

  const measureTarget = useCallback(() => {
    if (!open || !currentStep) return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = document.querySelector(
      `[data-tour="${currentStep.target}"]`
    ) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [open, currentStep]);

  // Scroll target smoothly into view whenever step changes
  useEffect(() => {
    if (!open || !currentStep) return;
    const el = document.querySelector(
      `[data-tour="${currentStep.target}"]`
    ) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    }
    const t1 = setTimeout(measureTarget, 80);
    const t2 = setTimeout(measureTarget, 320);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [open, stepIdx, currentStep, measureTarget]);

  useLayoutEffect(() => {
    if (!open) return;
    measureTarget();
    if (popupRef.current) {
      setMeasuredH(popupRef.current.offsetHeight);
    }
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [open, stepIdx, measureTarget]);

  const closeTour = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Ignore storage quota errors
    }
  }, [storageKey]);

  // Keyboard navigation: Left, Right, Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTour();
      if (e.key === "ArrowRight") {
        setStepIdx((i) => (i < activeSteps.length - 1 ? i + 1 : i));
      }
      if (e.key === "ArrowLeft") {
        setStepIdx((i) => (i > 0 ? i - 1 : 0));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, activeSteps.length, closeTour]);

  if (!open || !currentStep) return null;

  const POPUP_W = Math.min(352, viewport.w - 32);
  const POPUP_H = Math.min(measuredH, viewport.h - 32);
  const PAD = 6;
  const GAP = 14;

  // Determine optimal placement avoiding viewport clipping
  let placement: "top" | "bottom" | "left" | "right" =
    currentStep.placement || "bottom";

  let popupTop = Math.max(16, (viewport.h - POPUP_H) / 2);
  let popupLeft = Math.max(16, (viewport.w - POPUP_W) / 2);
  let arrowSide: "top" | "bottom" | "left" | "right" | null = null;
  let arrowOffset = 40;

  if (rect) {
    const spaceBelow = viewport.h - (rect.top + rect.height);
    const spaceAbove = rect.top;
    const spaceRight = viewport.w - (rect.left + rect.width);
    const spaceLeft = rect.left;

    if (placement === "bottom" && spaceBelow < POPUP_H + 24 && spaceAbove > spaceBelow) {
      placement = "top";
    } else if (placement === "top" && spaceAbove < POPUP_H + 24 && spaceBelow > spaceAbove) {
      placement = "bottom";
    } else if (placement === "right" && spaceRight < POPUP_W + 24) {
      placement = spaceLeft > POPUP_W + 24 ? "left" : spaceBelow > POPUP_H ? "bottom" : "top";
    } else if (placement === "left" && spaceLeft < POPUP_W + 24) {
      placement = spaceRight > POPUP_W + 24 ? "right" : spaceBelow > POPUP_H ? "bottom" : "top";
    }

    const targetCenterX = rect.left + rect.width / 2;
    const targetCenterY = rect.top + rect.height / 2;

    if (placement === "bottom") {
      popupTop = Math.min(viewport.h - POPUP_H - 16, rect.top + rect.height + GAP);
      popupLeft = Math.max(16, Math.min(viewport.w - POPUP_W - 16, targetCenterX - POPUP_W / 2));
      arrowSide = "top";
      arrowOffset = Math.max(20, Math.min(POPUP_W - 28, targetCenterX - popupLeft));
    } else if (placement === "top") {
      popupTop = Math.max(16, rect.top - POPUP_H - GAP);
      popupLeft = Math.max(16, Math.min(viewport.w - POPUP_W - 16, targetCenterX - POPUP_W / 2));
      arrowSide = "bottom";
      arrowOffset = Math.max(20, Math.min(POPUP_W - 28, targetCenterX - popupLeft));
    } else if (placement === "right") {
      popupLeft = Math.min(viewport.w - POPUP_W - 16, rect.left + rect.width + GAP);
      popupTop = Math.max(16, Math.min(viewport.h - POPUP_H - 16, targetCenterY - POPUP_H / 2));
      arrowSide = "left";
      arrowOffset = Math.max(24, Math.min(POPUP_H - 28, targetCenterY - popupTop));
    } else {
      popupLeft = Math.max(16, rect.left - POPUP_W - GAP);
      popupTop = Math.max(16, Math.min(viewport.h - POPUP_H - 16, targetCenterY - POPUP_H / 2));
      arrowSide = "right";
      arrowOffset = Math.max(24, Math.min(POPUP_H - 28, targetCenterY - popupTop));
    }
  }

  const isLast = stepIdx >= activeSteps.length - 1;

  return (
    <div
      className="fixed inset-0 z-[100]"
      role="dialog"
      aria-modal="true"
      aria-label={`${pageName} guided tutorial`}
    >
      {/* Click-outside backdrop */}
      {!rect && (
        <div
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
          onClick={closeTour}
        />
      )}

      {/* Spotlight Cutout Frame around the target feature */}
      {rect && (
        <>
          <div
            className="fixed inset-0"
            onClick={closeTour}
            aria-hidden="true"
          />
          <div
            style={{
              top: Math.max(2, rect.top - PAD),
              left: Math.max(2, rect.left - PAD),
              width: rect.width + PAD * 2,
              height: rect.height + PAD * 2,
              boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.48)",
            }}
            className="pointer-events-none fixed rounded-lg border-2 border-[#2563EB] ring-4 ring-blue-500/20 transition-all duration-200"
          />
        </>
      )}

      {/* Anchored Tutorial Popup with Directional Pointer */}
      <div
        ref={popupRef}
        style={{
          top: popupTop,
          left: popupLeft,
          width: POPUP_W,
        }}
        className="fixed z-[105] max-h-[calc(100vh-32px)] overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.22)] transition-all duration-200"
      >
        {/* Pointer Arrow */}
        {arrowSide === "top" && (
          <div
            style={{ left: arrowOffset - 6 }}
            className="absolute -top-[7px] h-3 w-3 rotate-45 border-l border-t border-[#E2E8F0] bg-white"
          />
        )}
        {arrowSide === "bottom" && (
          <div
            style={{ left: arrowOffset - 6 }}
            className="absolute -bottom-[7px] h-3 w-3 rotate-45 border-b border-r border-[#E2E8F0] bg-white"
          />
        )}
        {arrowSide === "left" && (
          <div
            style={{ top: arrowOffset - 6 }}
            className="absolute -left-[7px] h-3 w-3 rotate-45 border-b border-l border-[#E2E8F0] bg-white"
          />
        )}
        {arrowSide === "right" && (
          <div
            style={{ top: arrowOffset - 6 }}
            className="absolute -right-[7px] h-3 w-3 rotate-45 border-r border-t border-[#E2E8F0] bg-white"
          />
        )}

        {/* Header */}
        <div className="flex items-center justify-between">
          <span className="font-mono-code text-[10.5px] font-semibold uppercase tracking-wider text-[#2563EB]">
            Step {stepIdx + 1} of {activeSteps.length} · {pageName}
          </span>
          <button
            type="button"
            onClick={closeTour}
            className="rounded p-1 text-[#94A3B8] hover:bg-slate-100 hover:text-[#0F172A]"
            aria-label="Close tutorial"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="mt-2 text-[15px] font-bold tracking-tight text-[#0F172A]">
          {currentStep.title}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
          {currentStep.description}
        </p>

        {/* How it works callout */}
        <div className="mt-3 rounded-md border border-blue-100 bg-[#F8FAFC] p-2.5 text-[11.5px] leading-relaxed text-[#334155]">
          <div className="flex items-center gap-1.5 font-semibold text-[#0F172A]">
            <Lightbulb className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>How it works</span>
          </div>
          <p className="mt-1">{currentStep.howItWorks}</p>
        </div>

        {/* Footer Controls */}
        <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
          <button
            type="button"
            onClick={closeTour}
            className="text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  closeTour();
                } else {
                  setStepIdx((i) => i + 1);
                }
              }}
              className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <span>{isLast ? "Done" : "Next"}</span>
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Inline contextual feature tooltip/popover (`?` button next to complex features).
 */
export function FeatureHint({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 160)}
        aria-label={`Explain ${title}`}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-blue-50 hover:text-[#2563EB]"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span className="absolute left-1/2 top-full z-50 mt-2 w-64 -translate-x-1/2 rounded-lg border border-[#E2E8F0] bg-white p-3 text-left shadow-lg">
          <span className="block text-[11.5px] font-bold text-[#0F172A]">
            {title}
          </span>
          <span className="mt-1 block text-[11px] font-normal leading-relaxed text-[#475569]">
            {body}
          </span>
        </span>
      )}
    </span>
  );
}
