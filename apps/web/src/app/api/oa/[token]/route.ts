import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { inspectSqlSchema, runSqlAssessmentQuery } from "@/lib/sandbox/sql-runner";
import { executeCodeSubmission, TestCaseSpec } from "@/lib/sandbox/code-runner";
import { dispatchOrgWebhooks } from "@/lib/webhooks";

/**
 * Loads sanitized OA payload for candidate.
 * SECURITY: Never sends hidden test cases, MCQ correct answers, or expected SQL queries to browser!
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { inviteToken: token },
    include: {
      org: { select: { name: true, slug: true } },
      candidate: { select: { name: true, email: true } },
      assessment: {
        include: {
          questions: {
            orderBy: { orderIndex: "asc" },
            include: { question: true },
          },
        },
      },
      integrityEvents: { orderBy: { occurredAt: "desc" }, take: 20 },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Invalid or expired assessment link." }, { status: 404 });
  }

  const sanitizedQuestions = await Promise.all(
    attempt.assessment.questions.map(async (aq) => {
      const q = aq.question;
      const allTests = q.testCasesJson
        ? (JSON.parse(q.testCasesJson) as TestCaseSpec[])
        : [];
      const publicTests = allTests.filter((t) => !t.hidden);
      const hiddenTestCount = allTests.length - publicTests.length;

      const schemaTables =
        q.type === "SQL" && q.sqlSchemaSql
          ? await inspectSqlSchema(q.sqlSchemaSql, q.sqlSampleSeedSql || "")
          : [];

      return {
        id: q.id,
        type: q.type,
        title: q.title,
        promptMd: q.promptMd,
        difficulty: q.difficulty,
        points: aq.pointsOverride ?? q.points,
        mcqOptions: q.mcqOptionsJson ? JSON.parse(q.mcqOptionsJson) : [],
        starterCode: q.starterCodeJson ? JSON.parse(q.starterCodeJson) : {},
        publicTests,
        hiddenTestCount,
        schemaTables,
      };
    })
  );

  const now = Date.now();
  const serverRemainingSec = attempt.expiresAt
    ? Math.max(0, Math.floor((attempt.expiresAt.getTime() - now) / 1000))
    : attempt.assessment.durationSec;

  return NextResponse.json({
    attempt: {
      id: attempt.id,
      status: attempt.status,
      consentAcceptedAt: attempt.consentAcceptedAt,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      serverRemainingSec,
      score: attempt.score,
      dsaScore: attempt.dsaScore,
      sqlScore: attempt.sqlScore,
      mcqScore: attempt.mcqScore,
      integrityScore: attempt.integrityScore,
      integrityFlagsCount: attempt.integrityFlagsCount,
      lockdownVerified: attempt.lockdownVerified,
      proctorNotice: attempt.proctorNotice,
      drafts: JSON.parse(attempt.draftsJson || "{}"),
    },
    org: attempt.org,
    candidate: attempt.candidate,
    assessment: {
      id: attempt.assessment.id,
      title: attempt.assessment.title,
      description: attempt.assessment.description,
      durationSec: attempt.assessment.durationSec,
      strictLockdown: attempt.assessment.strictLockdown,
      proctoringConfig: JSON.parse(attempt.assessment.proctoringConfigJson || "{}"),
    },
    questions: sanitizedQuestions,
  });
}

/**
 * Starts the server-authoritative OA timer after candidate accepts proctoring consent.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { inviteToken: token },
    include: { assessment: true },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
  }

  const lockdownHeader = req.headers.get("x-candor-lockdown-attestation");
  const isLockdown = Boolean(lockdownHeader);

  if (attempt.assessment.strictLockdown && !isLockdown) {
    return NextResponse.json(
      {
        error:
          "Strict Lockdown Mode is enabled. Please launch this link inside the Candor Lockdown Desktop Client.",
      },
      { status: 403 }
    );
  }

  if (attempt.startedAt && attempt.expiresAt) {
    return NextResponse.json({
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      serverRemainingSec: Math.max(
        0,
        Math.floor((attempt.expiresAt.getTime() - Date.now()) / 1000)
      ),
    });
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + attempt.assessment.durationSec * 1000);

  const updated = await prisma.assessmentAttempt.update({
    where: { id: attempt.id },
    data: {
      consentAcceptedAt: now,
      startedAt: now,
      expiresAt,
      lockdownVerified: isLockdown,
      status: "IN_PROGRESS",
    },
  });

  return NextResponse.json({
    startedAt: updated.startedAt,
    expiresAt: updated.expiresAt,
    serverRemainingSec: attempt.assessment.durationSec,
  });
}

/**
 * Auto-saves candidate drafts + stores compressed code replay snapshots.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const body = (await req.json()) as {
    drafts?: Record<string, unknown>;
    snapshot?: {
      questionId: string;
      language: string;
      code: string;
      eventLabel?: string;
    };
  };

  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { inviteToken: token },
  });
  if (!attempt || attempt.status === "SUBMITTED") {
    return NextResponse.json({ error: "Attempt closed" }, { status: 400 });
  }

  if (body.drafts) {
    await prisma.assessmentAttempt.update({
      where: { id: attempt.id },
      data: { draftsJson: JSON.stringify(body.drafts) },
    });
  }

  if (body.snapshot) {
    const elapsedSec = attempt.startedAt
      ? Math.max(0, Math.floor((Date.now() - attempt.startedAt.getTime()) / 1000))
      : 0;
    await prisma.codeReplaySnapshot.create({
      data: {
        attemptId: attempt.id,
        questionId: body.snapshot.questionId,
        language: body.snapshot.language,
        code: body.snapshot.code,
        elapsedSec,
        eventLabel: body.snapshot.eventLabel || null,
      },
    });
  }

  return NextResponse.json({
    ok: true,
    serverRemainingSec: attempt.expiresAt
      ? Math.max(0, Math.floor((attempt.expiresAt.getTime() - Date.now()) / 1000))
      : 0,
    proctorNotice: attempt.proctorNotice,
  });
}

/**
 * Final OA submission & full grading across MCQ + DSA (including hidden tests) + SQL (including hidden datasets).
 */
export async function PUT(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const body = (await req.json()) as {
    answers: Record<
      string,
      {
        selectedOption?: string;
        code?: string;
        language?: string;
      }
    >;
  };

  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { inviteToken: token },
    include: {
      candidate: true,
      assessment: {
        include: {
          questions: {
            include: { question: true },
          },
        },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }

  // Enforce server-authoritative timer (+ 15s network grace window)
  if (
    attempt.expiresAt &&
    Date.now() > attempt.expiresAt.getTime() + 15_000 &&
    attempt.status !== "SUBMITTED"
  ) {
    await prisma.assessmentAttempt.update({
      where: { id: attempt.id },
      data: { status: "EXPIRED" },
    });
  }

  let totalEarned = 0;
  let totalPossible = 0;
  let mcqEarned = 0,
    mcqPossible = 0;
  let dsaEarned = 0,
    dsaPossible = 0;
  let sqlEarned = 0,
    sqlPossible = 0;

  for (const aq of attempt.assessment.questions) {
    const q = aq.question;
    const pts = aq.pointsOverride ?? q.points;
    totalPossible += pts;
    const ans = body.answers?.[q.id];

    if (q.type === "MCQ") {
      mcqPossible += pts;
      const correct = q.mcqCorrectJson
        ? (JSON.parse(q.mcqCorrectJson) as string[])
        : [];
      if (ans?.selectedOption && correct.includes(ans.selectedOption)) {
        mcqEarned += pts;
        totalEarned += pts;
      }
    } else if (q.type === "CODE") {
      dsaPossible += pts;
      if (ans?.code) {
        const tests = q.testCasesJson
          ? (JSON.parse(q.testCasesJson) as TestCaseSpec[])
          : [];
        const res = await executeCodeSubmission({
          language: ans.language || "python",
          sourceCode: ans.code,
          testCases: tests,
          includeHidden: true,
          timeoutMs: q.timeLimitMs,
        });
        const ratio = res.totalTests > 0 ? res.passedTests / res.totalTests : 0;
        const earned = Math.round(pts * ratio);
        dsaEarned += earned;
        totalEarned += earned;

        await prisma.submission.create({
          data: {
            attemptId: attempt.id,
            questionId: q.id,
            language: ans.language || "python",
            sourceCode: ans.code,
            mode: "SUBMIT",
            status: res.status,
            passedTests: res.passedTests,
            totalTests: res.totalTests,
            runtimeMs: res.runtimeMs,
            stdout: res.stdout,
            stderr: res.stderr,
          },
        });
      }
    } else if (q.type === "SQL") {
      sqlPossible += pts;
      if (ans?.code && q.sqlSchemaSql) {
        const res = await runSqlAssessmentQuery({
          schemaSql: q.sqlSchemaSql,
          sampleSeedSql: q.sqlSampleSeedSql || "",
          hiddenSeedSql: q.sqlHiddenSeedSql,
          expectedQuery: q.sqlExpectedQuery,
          candidateSql: ans.code,
          orderSensitive: q.sqlOrderSensitive,
          includeHidden: true,
        });
        const ratio = res.totalTests > 0 ? res.passedTests / res.totalTests : 0;
        const earned = Math.round(pts * ratio);
        sqlEarned += earned;
        totalEarned += earned;

        await prisma.submission.create({
          data: {
            attemptId: attempt.id,
            questionId: q.id,
            language: "sql",
            sourceCode: ans.code,
            mode: "SUBMIT",
            status: res.status,
            passedTests: res.passedTests,
            totalTests: res.totalTests,
            runtimeMs: res.runtimeMs,
            stderr: res.stderr,
            resultRowsJson: JSON.stringify(res.rows.slice(0, 50)),
          },
        });
      }
    }
  }

  const finalPct = totalPossible
    ? Math.round((totalEarned / totalPossible) * 100)
    : 0;
  const dsaPct = dsaPossible ? Math.round((dsaEarned / dsaPossible) * 100) : null;
  const sqlPct = sqlPossible ? Math.round((sqlEarned / sqlPossible) * 100) : null;
  const mcqPct = mcqPossible ? Math.round((mcqEarned / mcqPossible) * 100) : null;

  const updated = await prisma.assessmentAttempt.update({
    where: { id: attempt.id },
    data: {
      status: "SUBMITTED",
      submittedAt: new Date(),
      score: finalPct,
      dsaScore: dsaPct,
      sqlScore: sqlPct,
      mcqScore: mcqPct,
      draftsJson: JSON.stringify(body.answers || {}),
    },
  });

  if (attempt.applicationId) {
    await prisma.application.update({
      where: { id: attempt.applicationId },
      data: {
        oaScore: finalPct,
        sqlScore: sqlPct ?? finalPct,
        integrityScore: updated.integrityScore,
        overallScore: finalPct,
      },
    });
  }

  dispatchOrgWebhooks(attempt.orgId, "assessment.submitted", {
    attemptId: attempt.id,
    candidateEmail: attempt.candidate.email,
    score: finalPct,
    sqlScore: sqlPct,
    integrityScore: updated.integrityScore,
  }).catch(() => {});

  return NextResponse.json({
    score: finalPct,
    dsaScore: dsaPct,
    sqlScore: sqlPct,
    mcqScore: mcqPct,
    integrityScore: updated.integrityScore,
  });
}
