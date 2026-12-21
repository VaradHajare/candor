import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, requireSession } from "@/lib/auth";
import { computeCodeSimilarity } from "@/lib/integrity";
import { recordAuditLog } from "@/lib/webhooks";

export async function GET() {
  try {
    const session = await requireSession();
    const questions = await prisma.question.findMany({
      where: { orgId: session.orgId },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { submissions: true } },
      },
    });
    return NextResponse.json({ questions });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch questions" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER", "INTERVIEWER"]);
    const body = (await req.json()) as {
      type: "MCQ" | "CODE" | "SQL" | "TEXT";
      title: string;
      promptMd: string;
      difficulty?: string;
      points?: number;
      tags?: string[];
      mcqOptions?: Array<{ id: string; text: string }>;
      mcqCorrect?: string[];
      starterCode?: Record<string, string>;
      testCases?: Array<{
        name: string;
        input: string;
        expectedOutput: string;
        hidden: boolean;
      }>;
      sqlSchemaSql?: string;
      sqlSampleSeedSql?: string;
      sqlHiddenSeedSql?: string;
      sqlExpectedQuery?: string;
      sqlOrderSensitive?: boolean;
    };

    if (!body.title?.trim() || !body.promptMd?.trim()) {
      return NextResponse.json(
        { error: "Title and problem prompt are required." },
        { status: 400 }
      );
    }

    const question = await prisma.question.create({
      data: {
        orgId: session.orgId,
        type: body.type || "CODE",
        title: body.title.trim(),
        promptMd: body.promptMd.trim(),
        difficulty: body.difficulty || "MEDIUM",
        points: body.points ?? 100,
        tagsJson: JSON.stringify(body.tags || []),
        mcqOptionsJson: body.mcqOptions ? JSON.stringify(body.mcqOptions) : null,
        mcqCorrectJson: body.mcqCorrect ? JSON.stringify(body.mcqCorrect) : null,
        starterCodeJson: body.starterCode ? JSON.stringify(body.starterCode) : null,
        testCasesJson: body.testCases ? JSON.stringify(body.testCases) : null,
        sqlSchemaSql: body.sqlSchemaSql || null,
        sqlSampleSeedSql: body.sqlSampleSeedSql || null,
        sqlHiddenSeedSql: body.sqlHiddenSeedSql || null,
        sqlExpectedQuery: body.sqlExpectedQuery || null,
        sqlOrderSensitive: Boolean(body.sqlOrderSensitive),
      },
    });

    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "question.created",
      targetType: "Question",
      targetId: question.id,
      metadata: { type: question.type, title: question.title },
    });

    return NextResponse.json({ question }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create question" }, { status: 500 });
  }
}

/**
 * Cross-candidate AST/token shingle plagiarism check for a question.
 */
export async function PUT(req: Request) {
  try {
    const session = await requireSession();
    const { questionId } = (await req.json()) as { questionId: string };
    const question = await prisma.question.findFirst({
      where: { id: questionId, orgId: session.orgId },
    });
    if (!question) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    const submissions = await prisma.submission.findMany({
      where: { questionId: question.id },
      include: {
        attempt: { include: { candidate: { select: { name: true, email: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Latest submission per candidate
    const latestByCandidate = new Map<
      string,
      { name: string; email: string; code: string; language: string }
    >();
    for (const s of submissions) {
      const email = s.attempt.candidate.email;
      if (!latestByCandidate.has(email)) {
        latestByCandidate.set(email, {
          name: s.attempt.candidate.name,
          email,
          code: s.sourceCode,
          language: s.language,
        });
      }
    }

    const list = Array.from(latestByCandidate.values());
    const pairs: Array<{
      candidateA: string;
      candidateB: string;
      similarityPct: number;
      flagged: boolean;
    }> = [];

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const sim = computeCodeSimilarity(list[i].code, list[j].code);
        pairs.push({
          candidateA: list[i].name,
          candidateB: list[j].name,
          similarityPct: sim,
          flagged: sim >= 80,
        });
      }
    }

    pairs.sort((a, b) => b.similarityPct - a.similarityPct);
    return NextResponse.json({
      questionTitle: question.title,
      submissionsAnalyzed: list.length,
      pairs,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Plagiarism scan failed" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireSession(["OWNER", "ADMIN", "RECRUITER"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    const existing = await prisma.question.findFirst({
      where: { id, orgId: session.orgId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }
    await prisma.question.delete({ where: { id: existing.id } });
    await recordAuditLog({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      action: "question.deleted",
      targetType: "Question",
      targetId: existing.id,
      metadata: { title: existing.title },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete question" }, { status: 500 });
  }
}
