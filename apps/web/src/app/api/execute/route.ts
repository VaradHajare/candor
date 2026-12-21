import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { executeCodeSubmission, TestCaseSpec } from "@/lib/sandbox/code-runner";
import { runSqlAssessmentQuery } from "@/lib/sandbox/sql-runner";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

/**
 * Sandboxed execution endpoint for BOTH DSA Coding and Ephemeral SQL queries.
 * Used in Timed OA workspaces and Live Collaborative Interview Rooms.
 */
export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`exec:${getClientIp(req)}`, 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Execution rate limit reached. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    const body = (await req.json()) as {
      mode?: "RUN" | "SUBMIT";
      language: string;
      sourceCode: string;
      questionId?: string;
      attemptToken?: string;
      customSchemaSql?: string;
      customSeedSql?: string;
    };

    const lang = (body.language || "python").toLowerCase();
    const includeHidden = body.mode === "SUBMIT";

    let attemptId: string | null = null;
    if (body.attemptToken) {
      const attempt = await prisma.assessmentAttempt.findUnique({
        where: { inviteToken: body.attemptToken },
      });
      if (!attempt) {
        return NextResponse.json({ error: "Invalid attempt session." }, { status: 404 });
      }
      if (attempt.expiresAt && Date.now() > attempt.expiresAt.getTime() + 15_000) {
        return NextResponse.json(
          { error: "Assessment timer has expired." },
          { status: 403 }
        );
      }
      attemptId = attempt.id;
    }

    const question = body.questionId
      ? await prisma.question.findUnique({ where: { id: body.questionId } })
      : null;

    if (lang === "sql" || lang === "postgresql" || question?.type === "SQL") {
      const defaultSchema = `CREATE TABLE departments (id INT PRIMARY KEY, dept_name VARCHAR(100)); CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(100), dept_id INT, salary INT);`;
      const defaultSeed = `INSERT INTO departments VALUES (1, 'Engineering'), (2, 'Product'); INSERT INTO employees VALUES (1, 'Priya Nair', 1, 185000), (2, 'Marcus Chen', 1, 172000), (3, 'Sofia Rossi', 1, 168000), (4, 'Elena Vance', 2, 164000);`;

      const sqlRes = await runSqlAssessmentQuery({
        schemaSql: question?.sqlSchemaSql || body.customSchemaSql || defaultSchema,
        sampleSeedSql:
          question?.sqlSampleSeedSql || body.customSeedSql || defaultSeed,
        hiddenSeedSql: question?.sqlHiddenSeedSql,
        expectedQuery: question?.sqlExpectedQuery,
        candidateSql: body.sourceCode,
        orderSensitive: question?.sqlOrderSensitive ?? false,
        includeHidden,
      });

      if (attemptId && question) {
        await prisma.submission.create({
          data: {
            attemptId,
            questionId: question.id,
            language: "sql",
            sourceCode: body.sourceCode,
            mode: includeHidden ? "SUBMIT" : "RUN",
            status: sqlRes.status,
            passedTests: sqlRes.passedTests,
            totalTests: sqlRes.totalTests,
            runtimeMs: sqlRes.runtimeMs,
            stderr: sqlRes.stderr,
            resultRowsJson: JSON.stringify(sqlRes.rows.slice(0, 50)),
          },
        });
      }

      return NextResponse.json({ kind: "SQL", result: sqlRes });
    }

    const testCases: TestCaseSpec[] = question?.testCasesJson
      ? (JSON.parse(question.testCasesJson) as TestCaseSpec[])
      : [];

    const codeRes = await executeCodeSubmission({
      language: lang,
      sourceCode: body.sourceCode,
      testCases,
      includeHidden,
      timeoutMs: question?.timeLimitMs ?? 3000,
    });

    if (attemptId && question) {
      await prisma.submission.create({
        data: {
          attemptId,
          questionId: question.id,
          language: lang,
          sourceCode: body.sourceCode,
          mode: includeHidden ? "SUBMIT" : "RUN",
          status: codeRes.status,
          passedTests: codeRes.passedTests,
          totalTests: codeRes.totalTests,
          runtimeMs: codeRes.runtimeMs,
          stdout: codeRes.stdout,
          stderr: codeRes.stderr,
        },
      });
    }

    return NextResponse.json({ kind: "CODE", result: codeRes });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sandbox execution failed" },
      { status: 500 }
    );
  }
}
