export type IntegrityEventType =
  | "TAB_SWITCH"
  | "WINDOW_BLUR"
  | "FULLSCREEN_EXIT"
  | "LARGE_PASTE"
  | "DEVTOOLS_OPEN"
  | "MULTI_DISPLAY"
  | "BURST_INSERT"
  | "LOCKDOWN_PROCESS";

export interface IntegrityEventLike {
  type: string;
  severity: string;
  summary: string;
  occurredAt?: Date | string;
}

const PENALTIES: Record<string, number> = {
  TAB_SWITCH: 6,
  WINDOW_BLUR: 4,
  FULLSCREEN_EXIT: 8,
  LARGE_PASTE: 14,
  BURST_INSERT: 12,
  DEVTOOLS_OPEN: 18,
  MULTI_DISPLAY: 10,
  LOCKDOWN_PROCESS: 25,
};

export function classifyEventSeverity(type: string, charCount = 0): "INFO" | "LOW" | "MEDIUM" | "HIGH" {
  switch (type) {
    case "LOCKDOWN_PROCESS":
    case "DEVTOOLS_OPEN":
      return "HIGH";
    case "LARGE_PASTE":
      return charCount > 120 ? "HIGH" : "MEDIUM";
    case "BURST_INSERT":
    case "FULLSCREEN_EXIT":
    case "MULTI_DISPLAY":
      return "MEDIUM";
    case "TAB_SWITCH":
    case "WINDOW_BLUR":
      return "LOW";
    default:
      return "INFO";
  }
}

/**
 * Explainable integrity score (0–100). Never blindly auto-bans; produces transparent risk breakdown.
 */
export function computeIntegrityScore(events: IntegrityEventLike[]): {
  score: number;
  flagsCount: number;
  tier: "CLEAR" | "REVIEW" | "FLAGGED";
  breakdown: Record<string, number>;
} {
  let penalty = 0;
  const breakdown: Record<string, number> = {};
  let flagsCount = 0;

  for (const ev of events) {
    if (ev.severity === "INFO") continue;
    flagsCount++;
    breakdown[ev.type] = (breakdown[ev.type] || 0) + 1;
    const base = PENALTIES[ev.type] ?? 5;
    const sevMultiplier =
      ev.severity === "HIGH" ? 1.25 : ev.severity === "MEDIUM" ? 1.0 : 0.75;
    penalty += Math.round(base * sevMultiplier);
  }

  const score = Math.max(0, Math.min(100, 100 - penalty));
  const tier = score >= 85 ? "CLEAR" : score >= 65 ? "REVIEW" : "FLAGGED";
  return { score, flagsCount, tier, breakdown };
}

/**
 * Token-shingle Jaccard similarity detector for cross-candidate code/SQL plagiarism detection.
 */
function tokenizeCode(source: string): string[] {
  const stripped = source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/.*/g, " ")
    .replace(/#.*/g, " ")
    .replace(/--.*/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
  return stripped.match(/[a-z_][a-z0-9_]*|[0-9]+|[+\-*/=<>!]+/g) || [];
}

function shingles(tokens: string[], k = 4): Set<string> {
  const set = new Set<string>();
  if (tokens.length < k) {
    if (tokens.length > 0) set.add(tokens.join(" "));
    return set;
  }
  for (let i = 0; i <= tokens.length - k; i++) {
    set.add(tokens.slice(i, i + k).join(" "));
  }
  return set;
}

export function computeCodeSimilarity(codeA: string, codeB: string): number {
  const setA = shingles(tokenizeCode(codeA));
  const setB = shingles(tokenizeCode(codeB));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const s of setA) {
    if (setB.has(s)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : Math.round((intersection / union) * 100);
}
