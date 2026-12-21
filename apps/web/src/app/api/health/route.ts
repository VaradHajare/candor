import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isBlobStorageEnabled } from "@/lib/storage";

export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      service: "candor-web",
      db: "connected",
      dbProvider: "postgresql",
      resumeStorage: isBlobStorageEnabled() ? "vercel-blob" : "local",
      latencyMs: Date.now() - started,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        service: "candor-web",
        db: "unreachable",
        error: err instanceof Error ? err.message : "DB probe failed",
      },
      { status: 503 }
    );
  }
}
