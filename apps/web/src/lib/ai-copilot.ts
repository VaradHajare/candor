export interface CopilotPrompt {
  id: string;
  category: "COMPLEXITY" | "EDGE_CASE" | "DESIGN" | "SQL_OPTIMIZATION";
  question: string;
  rationale: string;
}

/**
 * Generates sharp, live code-verification follow-up questions tailored to the candidate's
 * exact code or SQL query, making it virtually impossible to fake understanding via a second device.
 * Uses OpenAI/Gemini when configured, and falls back to a deterministic AST/code-pattern analyzer.
 */
export async function generateVerificationPrompts(params: {
  code: string;
  language: string;
  problemTitle?: string;
}): Promise<CopilotPrompt[]> {
  const { code, language, problemTitle } = params;

  if (process.env.OPENAI_API_KEY && code.trim().length > 20) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are Candor's Interviewer Co-Pilot. Given a candidate's live code, return JSON { prompts: [{ id, category, question, rationale }] } with 3 sharp, specific verification questions an interviewer can ask to prove genuine understanding.",
            },
            {
              role: "user",
              content: `Problem: ${problemTitle || "Live Coding"}\nLanguage: ${language}\nCode:\n${code.slice(0, 4000)}`,
            },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content) as { prompts?: CopilotPrompt[] };
          if (parsed.prompts && parsed.prompts.length > 0) {
            return parsed.prompts.slice(0, 3);
          }
        }
      }
    } catch {
      // Fall through to deterministic code analyzer
    }
  }

  return analyzeCodeHeuristically(code, language);
}

function analyzeCodeHeuristically(
  code: string,
  language: string
): CopilotPrompt[] {
  const prompts: CopilotPrompt[] = [];
  const lower = code.toLowerCase();

  if (language.toLowerCase().includes("sql")) {
    if (/dense_rank|rank\(|row_number/i.test(code)) {
      prompts.push({
        id: "sql-window",
        category: "SQL_OPTIMIZATION",
        question:
          "Why did you choose DENSE_RANK() vs RANK() or ROW_NUMBER() here, and how does each behave on salary ties?",
        rationale: "Verifies real understanding of window-function tie semantics.",
      });
    }
    if (/with\s+[a-z0-9_]+\s+as/i.test(code)) {
      prompts.push({
        id: "sql-cte",
        category: "SQL_OPTIMIZATION",
        question:
          "How would PostgreSQL execute this CTE on a 50M-row table, and which composite index would speed up the PARTITION BY + ORDER BY?",
        rationale: "Probes query planner and indexing depth beyond syntax.",
      });
    }
    if (/left\s+join|inner\s+join|join/i.test(code)) {
      prompts.push({
        id: "sql-null",
        category: "EDGE_CASE",
        question:
          "What happens to departments with zero employees or NULL salaries in your current JOIN?",
        rationale: "Tests edge-case NULL and outer-join awareness.",
      });
    }
    while (prompts.length < 3) {
      prompts.push({
        id: `sql-gen-${prompts.length}`,
        category: "DESIGN",
        question:
          prompts.length === 0
            ? "Walk me through the logical execution order of your query (FROM → WHERE → GROUP BY → SELECT → ORDER BY)."
            : "If duplicate rows existed in the source table, how would you deduplicate without breaking aggregations?",
        rationale: "Standard live SQL verification check.",
      });
    }
    return prompts.slice(0, 3);
  }

  if (/heapq|priorityqueue|heappush/i.test(code)) {
    prompts.push({
      id: "heap-vs-sort",
      category: "COMPLEXITY",
      question:
        "Why did you use a min-heap instead of sorting or Quickselect, and what happens to time complexity when k approaches n?",
      rationale: "Detects memorized heap solutions vs true O(n log k) mastery.",
    });
  }

  if (/counter\(|dict|map|unordered_map|\{\}/i.test(lower)) {
    prompts.push({
      id: "hash-space",
      category: "COMPLEXITY",
      question:
        "What is the worst-case memory footprint of your hash map under streaming input with high cardinality?",
      rationale: "Tests space complexity and systems-level thinking.",
    });
  }

  if (/(?:def|function)\s+(\w+)\([\s\S]*\1\(/i.test(code)) {
    prompts.push({
      id: "recursion-stack",
      category: "EDGE_CASE",
      question:
        "What happens to the call stack if input depth reaches 10⁵? How would you convert this to an iterative approach?",
      rationale: "Tests stack-overflow edge-case awareness.",
    });
  }

  const nestedLoops = (code.match(/\b(for|while)\b/g) || []).length >= 2;
  if (nestedLoops) {
    prompts.push({
      id: "nested-loop",
      category: "COMPLEXITY",
      question:
        "You have multiple loop constructs here. Can you prove the tight Big-O time bound and whether it can be reduced to O(n)?",
      rationale: "Checks whether the candidate understands amortized vs quadratic time.",
    });
  }

  const fallbacks: CopilotPrompt[] = [
    {
      id: "edge-empty",
      category: "EDGE_CASE",
      question:
        "Trace your code line by line on an empty input, single-element input, and all-duplicate values.",
      rationale: "Exposes copy-pasted code that wasn't mentally traced.",
    },
    {
      id: "tradeoff-modify",
      category: "DESIGN",
      question:
        "If we changed the requirement to return results in deterministic tie-breaking order, which exact lines would you modify?",
      rationale: "Live mutation test that second-screen tools struggle to answer quickly.",
    },
    {
      id: "test-failure",
      category: "DESIGN",
      question:
        "Which input would be most likely to break your current implementation in production?",
      rationale: "Evaluates adversarial testing instincts.",
    },
  ];

  for (const fb of fallbacks) {
    if (prompts.length >= 3) break;
    prompts.push(fb);
  }

  return prompts.slice(0, 3);
}

export function synthesizeScorecardSummary(params: {
  candidateName: string;
  oaScore?: number | null;
  sqlScore?: number | null;
  integrityScore?: number | null;
  ratings: Record<string, number>;
  notes: string;
  recommendation: string;
}): string {
  const avgRating = Object.values(params.ratings).length
    ? (
        Object.values(params.ratings).reduce((a, b) => a + b, 0) /
        Object.values(params.ratings).length
      ).toFixed(1)
    : "N/A";
  const integrityNote =
    (params.integrityScore ?? 100) >= 85
      ? `verified clean session (${params.integrityScore ?? 100}/100 integrity)`
      : `flagged for human review (${params.integrityScore}/100 integrity)`;

  return `${params.candidateName} completed evaluation with an average rubric score of ${avgRating}/5.0, OA score ${params.oaScore ?? "N/A"}%, SQL score ${params.sqlScore ?? "N/A"}%, and a ${integrityNote}. Interviewer recommendation: ${params.recommendation.replace("_", " ")}. ${params.notes ? `Key notes: ${params.notes.slice(0, 220)}` : ""}`.trim();
}
