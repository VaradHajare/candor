import { spawn } from "node:child_process";

export interface SqlExecutionResult {
  status: "PASSED" | "FAILED" | "ERROR" | "TIMEOUT";
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  runtimeMs: number;
  stderr: string;
  passedTests: number;
  totalTests: number;
  testDetails: Array<{
    name: string;
    passed: boolean;
    hidden: boolean;
    expectedRows?: number;
    actualRows?: number;
    message: string;
  }>;
}

export interface ParsedSchemaTable {
  name: string;
  columns: Array<{ name: string; type: string; key?: string }>;
  sampleRows: Record<string, unknown>[];
}

const FORBIDDEN_SQL_PATTERNS = [
  /\bATTACH\s+DATABASE\b/i,
  /\bDETACH\s+DATABASE\b/i,
  /\bLOAD_EXTENSION\b/i,
  /\bPRAGMA\b/i,
  /\bVACUUM\b/i,
];

export function validateSqlSafety(sql: string): string | null {
  for (const rx of FORBIDDEN_SQL_PATTERNS) {
    if (rx.test(sql)) {
      return `Disallowed SQL statement detected (${rx.source}). Only standard query statements are permitted in the sandbox.`;
    }
  }
  return null;
}

interface WorkerSqlResponse {
  ok: boolean;
  columns: string[];
  rows: Record<string, unknown>[];
  error?: string;
  runtimeMs: number;
}

/**
 * Runs a single SQL query inside a fresh, isolated child process using in-memory SQLite.
 * Enforces strict wall-clock kill (timeoutMs) so infinite recursive CTEs cannot hang the server.
 */
async function executeSqlInIsolatedWorker(
  schemaSql: string,
  seedSql: string,
  candidateSql: string,
  timeoutMs = 2000,
  maxRows = 1000
): Promise<WorkerSqlResponse> {
  const payload = JSON.stringify({
    schemaSql,
    seedSql,
    candidateSql,
    maxRows,
  });

  const workerScript = `
    const { DatabaseSync } = require("node:sqlite");
    let raw = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (raw += c));
    process.stdin.on("end", () => {
      const start = Date.now();
      try {
        const { schemaSql, seedSql, candidateSql, maxRows } = JSON.parse(raw);
        const db = new DatabaseSync(":memory:");
        if (schemaSql) db.exec(schemaSql);
        if (seedSql) db.exec(seedSql);
        const trimmed = String(candidateSql || "").trim().replace(/;+$/, "");
        if (!trimmed) {
          process.stdout.write(JSON.stringify({ ok: false, columns: [], rows: [], error: "Empty SQL query.", runtimeMs: Date.now() - start }));
          return;
        }
        const stmt = db.prepare(trimmed);
        const all = stmt.all();
        const sliced = all.slice(0, maxRows);
        const columns = sliced.length > 0 ? Object.keys(sliced[0]) : [];
        process.stdout.write(JSON.stringify({ ok: true, columns, rows: sliced, runtimeMs: Date.now() - start }));
      } catch (err) {
        process.stdout.write(JSON.stringify({ ok: false, columns: [], rows: [], error: String(err && err.message ? err.message : err), runtimeMs: Date.now() - start }));
      }
    });
  `;

  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(process.execPath, ["--no-warnings", "-e", workerScript], {
      env: { NODE_ENV: "production", PATH: process.env.PATH || "" }, // Strip all host secrets
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let finished = false;

    const killTimer = setTimeout(() => {
      if (!finished) {
        finished = true;
        child.kill("SIGKILL");
        resolve({
          ok: false,
          columns: [],
          rows: [],
          error: `Query timed out after ${timeoutMs}ms (check for infinite recursive CTE or Cartesian join).`,
          runtimeMs: timeoutMs,
        });
      }
    }, timeoutMs);

    child.stdout.on("data", (d) => {
      stdout += d.toString();
      if (stdout.length > 1024 * 1024) {
        child.kill("SIGKILL");
      }
    });
    child.stderr.on("data", (d) => {
      stderr += d.toString();
    });

    child.on("close", () => {
      clearTimeout(killTimer);
      if (finished) return;
      finished = true;
      try {
        const parsed = JSON.parse(stdout) as WorkerSqlResponse;
        resolve(parsed);
      } catch {
        resolve({
          ok: false,
          columns: [],
          rows: [],
          error: stderr.trim() || "SQL sandbox execution error.",
          runtimeMs: Date.now() - start,
        });
      }
    });

    child.stdin.write(payload);
    child.stdin.end();
  });
}

function normalizeRows(
  rows: Record<string, unknown>[],
  orderSensitive: boolean
): string[] {
  const serialized = rows.map((row) =>
    JSON.stringify(
      Object.values(row).map((v) => {
        if (typeof v === "number") return Number(v.toFixed(4));
        if (v === null || v === undefined) return null;
        return String(v).trim();
      })
    )
  );
  if (!orderSensitive) {
    serialized.sort();
  }
  return serialized;
}

function compareResultSets(
  actual: Record<string, unknown>[],
  expected: Record<string, unknown>[],
  orderSensitive: boolean
): boolean {
  if (actual.length !== expected.length) return false;
  const normA = normalizeRows(actual, orderSensitive);
  const normE = normalizeRows(expected, orderSensitive);
  for (let i = 0; i < normA.length; i++) {
    if (normA[i] !== normE[i]) return false;
  }
  return true;
}

export async function runSqlAssessmentQuery(params: {
  schemaSql: string;
  sampleSeedSql: string;
  hiddenSeedSql?: string | null;
  expectedQuery?: string | null;
  candidateSql: string;
  orderSensitive?: boolean;
  includeHidden?: boolean;
  timeoutMs?: number;
}): Promise<SqlExecutionResult> {
  const safetyErr = validateSqlSafety(params.candidateSql);
  if (safetyErr) {
    return {
      status: "ERROR",
      columns: [],
      rows: [],
      rowCount: 0,
      runtimeMs: 0,
      stderr: safetyErr,
      passedTests: 0,
      totalTests: params.includeHidden && params.hiddenSeedSql ? 2 : 1,
      testDetails: [
        {
          name: "Security Check",
          passed: false,
          hidden: false,
          message: safetyErr,
        },
      ],
    };
  }

  const timeoutMs = params.timeoutMs ?? 2000;
  const sampleRun = await executeSqlInIsolatedWorker(
    params.schemaSql,
    params.sampleSeedSql,
    params.candidateSql,
    timeoutMs
  );

  if (!sampleRun.ok) {
    const isTimeout = sampleRun.error?.toLowerCase().includes("timed out");
    return {
      status: isTimeout ? "TIMEOUT" : "ERROR",
      columns: [],
      rows: [],
      rowCount: 0,
      runtimeMs: sampleRun.runtimeMs,
      stderr: sampleRun.error || "SQL Error",
      passedTests: 0,
      totalTests: params.includeHidden && params.hiddenSeedSql ? 2 : 1,
      testDetails: [
        {
          name: "Sample Dataset",
          passed: false,
          hidden: false,
          message: sampleRun.error || "Query failed to execute.",
        },
      ],
    };
  }

  const testDetails: SqlExecutionResult["testDetails"] = [];
  let passedTests = 0;
  let totalTests = 0;

  if (params.expectedQuery) {
    totalTests++;
    const expectedSample = await executeSqlInIsolatedWorker(
      params.schemaSql,
      params.sampleSeedSql,
      params.expectedQuery,
      timeoutMs
    );
    const sampleMatch =
      expectedSample.ok &&
      compareResultSets(
        sampleRun.rows,
        expectedSample.rows,
        Boolean(params.orderSensitive)
      );
    if (sampleMatch) passedTests++;
    testDetails.push({
      name: "Sample Dataset",
      passed: sampleMatch,
      hidden: false,
      expectedRows: expectedSample.rows.length,
      actualRows: sampleRun.rows.length,
      message: sampleMatch
        ? `Matched ${sampleRun.rows.length} rows (${sampleRun.runtimeMs}ms)`
        : `Output mismatch: got ${sampleRun.rows.length} rows, expected ${expectedSample.rows.length} rows`,
    });

    if (params.includeHidden && params.hiddenSeedSql) {
      totalTests++;
      const hiddenActual = await executeSqlInIsolatedWorker(
        params.schemaSql,
        params.hiddenSeedSql,
        params.candidateSql,
        timeoutMs
      );
      const hiddenExpected = await executeSqlInIsolatedWorker(
        params.schemaSql,
        params.hiddenSeedSql,
        params.expectedQuery,
        timeoutMs
      );
      const hiddenMatch =
        hiddenActual.ok &&
        hiddenExpected.ok &&
        compareResultSets(
          hiddenActual.rows,
          hiddenExpected.rows,
          Boolean(params.orderSensitive)
        );
      if (hiddenMatch) passedTests++;
      testDetails.push({
        name: "Hidden Edge-Case Dataset",
        passed: hiddenMatch,
        hidden: true,
        message: hiddenMatch
          ? `Passed hidden evaluation (${hiddenActual.runtimeMs}ms)`
          : hiddenActual.ok
            ? "Result set did not match hidden test cases"
            : hiddenActual.error || "Execution error on hidden dataset",
      });
    }
  } else {
    totalTests = 1;
    passedTests = 1;
    testDetails.push({
      name: "Ad-hoc Query Execution",
      passed: true,
      hidden: false,
      actualRows: sampleRun.rows.length,
      message: `Returned ${sampleRun.rows.length} rows (${sampleRun.runtimeMs}ms)`,
    });
  }

  return {
    status: passedTests === totalTests ? "PASSED" : "FAILED",
    columns: sampleRun.columns,
    rows: sampleRun.rows,
    rowCount: sampleRun.rows.length,
    runtimeMs: sampleRun.runtimeMs,
    stderr: "",
    passedTests,
    totalTests,
    testDetails,
  };
}

/**
 * Inspects a question's schema + sample seed SQL to return structured tables and sample rows
 * for the interactive Database Schema Inspector in Candor's IDE.
 */
export async function inspectSqlSchema(
  schemaSql: string,
  sampleSeedSql: string
): Promise<ParsedSchemaTable[]> {
  const tables: ParsedSchemaTable[] = [];
  const createRegex =
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]*?)\)\s*;/gi;
  let match: RegExpExecArray | null;

  while ((match = createRegex.exec(schemaSql)) !== null) {
    const tableName = match[1];
    const body = match[2];
    const colLines = body
      .split(",")
      .map((s) => s.trim())
      .filter(
        (s) =>
          s &&
          !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)\b/i.test(s)
      );
    const columns = colLines.map((line) => {
      const tokens = line.split(/\s+/);
      const name = tokens[0]?.replace(/["`[\]]/g, "") || "col";
      const type = (tokens[1] || "TEXT").toUpperCase();
      let key: string | undefined;
      if (/PRIMARY\s+KEY/i.test(line)) key = "PK";
      else if (/REFERENCES/i.test(line) || name.endsWith("_id")) key = "FK";
      return { name, type, key };
    });

    const sampleRes = await executeSqlInIsolatedWorker(
      schemaSql,
      sampleSeedSql,
      `SELECT * FROM ${tableName} LIMIT 5;`,
      1500,
      5
    );

    tables.push({
      name: tableName,
      columns,
      sampleRows: sampleRes.ok ? sampleRes.rows : [],
    });
  }

  return tables;
}
