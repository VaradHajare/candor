import { NextResponse } from "next/server";
import { generateVerificationPrompts } from "@/lib/ai-copilot";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      code: string;
      language: string;
      problemTitle?: string;
    };
    const prompts = await generateVerificationPrompts({
      code: body.code || "",
      language: body.language || "python",
      problemTitle: body.problemTitle,
    });
    return NextResponse.json({ prompts });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Co-Pilot failed" },
      { status: 500 }
    );
  }
}
