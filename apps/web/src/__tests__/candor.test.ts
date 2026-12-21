import { describe, it, expect } from "vitest";
import { executeCodeSubmission } from "@/lib/sandbox/code-runner";
import {
  inspectSqlSchema,
  runSqlAssessmentQuery,
} from "@/lib/sandbox/sql-runner";
import {
  evaluateEligibility,
  mapGoogleFormRow,
  parseCsv,
} from "@/lib/eligibility";
import { buildSamplePdfBuffer, validateResumeBuffer } from "@/lib/storage";
import {
  computeCodeSimilarity,
  computeIntegrityScore,
} from "@/lib/integrity";
import { generateVerificationPrompts } from "@/lib/ai-copilot";
import { checkRateLimit } from "@/lib/rate-limit";

describe("Candor Code Sandbox Security & Grading", () => {
  it("executes Python 3 DSA code against sample & hidden test cases", async () => {
    const res = await executeCodeSubmission({
      language: "python",
      sourceCode: `import sys\nnums = list(map(int, sys.stdin.read().split()))\nprint(sum(nums))\n`,
      testCases: [
        { name: "Sample", input: "1 2 3\n", expectedOutput: "6", hidden: false },
        { name: "Hidden", input: "10 20 30\n", expectedOutput: "60", hidden: true },
      ],
      includeHidden: true,
    });
    expect(res.status).toBe("PASSED");
    expect(res.passedTests).toBe(2);
    expect(res.totalTests).toBe(2);
  });

  it("terminates infinite loops safely within timeout", async () => {
    const res = await executeCodeSubmission({
      language: "javascript",
      sourceCode: `while (true) {}`,
      testCases: [{ input: "", expectedOutput: "" }],
      timeoutMs: 800,
    });
    expect(res.status).toBe("TIMEOUT");
  });

  it("scrubs host environment secrets from candidate execution", async () => {
    process.env.CANDOR_SESSION_SECRET = "super-secret-value";
    const res = await executeCodeSubmission({
      language: "javascript",
      sourceCode: `console.log(process.env.CANDOR_SESSION_SECRET || "CLEAN");`,
      testCases: [{ input: "", expectedOutput: "CLEAN" }],
    });
    expect(res.status).toBe("PASSED");
    expect(res.stdout.trim()).toBe("CLEAN");
  });
});

describe("Candor Ephemeral SQL Sandbox Security & Grading", () => {
  const schema = `CREATE TABLE departments (id INT PRIMARY KEY, dept_name VARCHAR(50));
CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50), dept_id INT REFERENCES departments(id), salary INT);`;
  const sampleSeed = `INSERT INTO departments VALUES (1, 'Eng'), (2, 'Product');
INSERT INTO employees VALUES (1, 'Priya', 1, 185000), (2, 'Marcus', 1, 172000), (3, 'Elena', 2, 164000);`;
  const hiddenSeed = `INSERT INTO departments VALUES (1, 'Eng');
INSERT INTO employees VALUES (1, 'A', 1, 200000), (2, 'B', 1, 200000), (3, 'C', 1, 150000);`;
  const expectedQuery = `WITH ranked AS (
  SELECT d.dept_name AS department, e.name AS employee_name, e.salary,
         DENSE_RANK() OVER (PARTITION BY d.dept_name ORDER BY e.salary DESC) AS rnk
  FROM employees e JOIN departments d ON e.dept_id = d.id
) SELECT department, employee_name, salary, rnk FROM ranked WHERE rnk <= 2 ORDER BY department, salary DESC;`;

  it("grades SQL CTE + DENSE_RANK window queries across sample and hidden datasets", async () => {
    const res = await runSqlAssessmentQuery({
      schemaSql: schema,
      sampleSeedSql: sampleSeed,
      hiddenSeedSql: hiddenSeed,
      expectedQuery,
      candidateSql: expectedQuery,
      includeHidden: true,
    });
    expect(res.status).toBe("PASSED");
    expect(res.passedTests).toBe(2);
    expect(res.rows.length).toBe(3);
  });

  it("blocks malicious ATTACH DATABASE / PRAGMA SQL commands", async () => {
    const res = await runSqlAssessmentQuery({
      schemaSql: schema,
      sampleSeedSql: sampleSeed,
      candidateSql: "ATTACH DATABASE '/tmp/hack.db' AS hack; SELECT 1;",
    });
    expect(res.status).toBe("ERROR");
    expect(res.stderr).toContain("Disallowed SQL");
  });

  it("kills infinite recursive CTE queries via worker timeout", async () => {
    const res = await runSqlAssessmentQuery({
      schemaSql: schema,
      sampleSeedSql: sampleSeed,
      candidateSql:
        "WITH RECURSIVE inf(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM inf) SELECT * FROM inf;",
      timeoutMs: 800,
    });
    expect(res.status).toBe("TIMEOUT");
  });

  it("parses schema tables and sample rows for interactive inspector", async () => {
    const tables = await inspectSqlSchema(schema, sampleSeed);
    expect(tables.map((t) => t.name)).toEqual(["departments", "employees"]);
    expect(tables[1].sampleRows.length).toBe(3);
  });
});

describe("Candidate Intake, Resume Magic-Byte Validation & CSV Import", () => {
  it("accepts genuine PDF resume buffers and rejects spoofed executables", () => {
    const validPdf = buildSamplePdfBuffer(["Aarav Sharma", "IIT Delhi"]);
    expect(validateResumeBuffer(validPdf, "resume.pdf", "application/pdf").ok).toBe(
      true
    );

    const fakeExe = Buffer.from("MZ\x90\x00ThisIsAnExecutableNotAPdf");
    const bad = validateResumeBuffer(fakeExe, "malware.pdf", "application/pdf");
    expect(bad.ok).toBe(false);
  });

  it("screens academic eligibility rules accurately", () => {
    const eligible = evaluateEligibility(
      { cgpa: 8.9, activeBacklogs: 0, gradYear: 2027, hasResume: true },
      { minCgpa: 7.5, maxBacklogs: 0, allowedGradYears: [2027], requireResume: true }
    );
    expect(eligible.status).toBe("ELIGIBLE");

    const ineligible = evaluateEligibility(
      { cgpa: 6.4, activeBacklogs: 2, gradYear: 2027, hasResume: true },
      { minCgpa: 7.5, maxBacklogs: 0, allowedGradYears: [2027], requireResume: true }
    );
    expect(ineligible.status).toBe("INELIGIBLE");
    expect(ineligible.failedChecks.length).toBe(2);
  });

  it("parses Google Forms CSV exports with quoted skills", () => {
    const csv = `Full Name,Email,College,Graduation Year,CGPA,Active Backlogs,Skills\n"Riya Sen",riya@iitk.ac.in,IIT Kanpur,2027,8.75,0,"Python, SQL, Go"`;
    const rows = parseCsv(csv).map(mapGoogleFormRow);
    expect(rows.length).toBe(1);
    expect(rows[0].name).toBe("Riya Sen");
    expect(rows[0].cgpa).toBe(8.75);
    expect(rows[0].skills).toEqual(["Python", "SQL", "Go"]);
  });
});

describe("Integrity Scoring, Plagiarism Similarity & AI Co-Pilot", () => {
  it("computes explainable integrity score tiers", () => {
    const clean = computeIntegrityScore([]);
    expect(clean.score).toBe(100);
    expect(clean.tier).toBe("CLEAR");

    const flagged = computeIntegrityScore([
      { type: "LARGE_PASTE", severity: "HIGH", summary: "Pasted 300 chars" },
      { type: "DEVTOOLS_OPEN", severity: "HIGH", summary: "DevTools opened" },
    ]);
    expect(flagged.score).toBeLessThan(65);
    expect(flagged.tier).toBe("FLAGGED");
  });

  it("detects high similarity on copied solutions and low similarity on distinct solutions", () => {
    const a = `def solve(arr):\n    res = []\n    for x in arr:\n        if x > 0: res.append(x * 2)\n    return sorted(res)`;
    const b = `def solve(arr):\n    # comment added\n    res = []\n    for x in arr:\n        if x > 0: res.append(x * 2)\n    return sorted(res)`;
    const c = `SELECT d.name, COUNT(*) FROM departments d GROUP BY d.name HAVING COUNT(*) > 5;`;
    expect(computeCodeSimilarity(a, b)).toBeGreaterThanOrEqual(90);
    expect(computeCodeSimilarity(a, c)).toBeLessThan(15);
  });

  it("generates targeted AI verification prompts for heap & SQL queries", async () => {
    const pyPrompts = await generateVerificationPrompts({
      code: "import heapq\nfrom collections import Counter\nheapq.heappush(h, (1, 2))",
      language: "python",
    });
    expect(pyPrompts.length).toBe(3);
    expect(pyPrompts[0].question.toLowerCase()).toContain("heap");

    const sqlPrompts = await generateVerificationPrompts({
      code: "WITH cte AS (SELECT DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) FROM emp JOIN dept ON emp.id=dept.id) SELECT * FROM cte;",
      language: "sql",
    });
    expect(sqlPrompts.length).toBe(3);
    expect(sqlPrompts[0].question).toContain("DENSE_RANK");
  });
});

describe("Production Rate Limiter", () => {
  it("allows requests within window and blocks bursts cleanly", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
  });
});
