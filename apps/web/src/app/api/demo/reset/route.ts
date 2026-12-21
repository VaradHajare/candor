import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, requireSession } from "@/lib/auth";
import { DEMO_ORG_SLUG, seedDemoWorkspace } from "@/lib/demo-seed";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

/**
 * Restores ONLY the Acme Engineering demo workspace to its clean 6-candidate baseline.
 * Strictly forbidden for real customer organizations.
 */
export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`demo-reset:${getClientIp(req)}`, 6, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Please wait ${rl.retryAfterSec}s before resetting the demo again.` },
        { status: 429 }
      );
    }

    const session = await requireSession();
    const org = await prisma.organization.findUnique({
      where: { id: session.orgId },
      select: { slug: true },
    });

    if (!org || org.slug !== DEMO_ORG_SLUG) {
      return NextResponse.json(
        { error: "Demo reset is only available in the Acme Engineering demo workspace." },
        { status: 403 }
      );
    }

    await seedDemoWorkspace(prisma, { reset: true });
    return NextResponse.json({
      ok: true,
      message: "Acme Engineering demo workspace restored to clean baseline.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reset demo" },
      { status: 500 }
    );
  }
}
