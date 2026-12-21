import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { DEMO_EMAIL, DEMO_ORG_SLUG, seedDemoWorkspace } from "@/lib/demo-seed";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

async function authenticateDemoSession() {
  let org = await prisma.organization.findUnique({
    where: { slug: DEMO_ORG_SLUG },
  });
  let recruiter = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
  });

  if (!org || !recruiter) {
    const seeded = await seedDemoWorkspace(prisma, { reset: false });
    org = seeded.org;
    recruiter = seeded.recruiter;
  }

  await setSessionCookie({
    userId: recruiter.id,
    orgId: org.id,
    role: "OWNER",
    email: recruiter.email,
    name: recruiter.name,
  });

  return {
    user: {
      id: recruiter.id,
      name: recruiter.name,
      email: recruiter.email,
      role: "OWNER",
      orgName: org.name,
      orgSlug: org.slug,
    },
  };
}

/**
 * 1-click Interactive Demo login (POST for client fetch buttons).
 */
export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`demo-auth:${getClientIp(req)}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    const result = await authenticateDemoSession();
    return NextResponse.json({
      ok: true,
      redirectTo: "/dashboard/candidates",
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not launch demo" },
      { status: 500 }
    );
  }
}

/**
 * 1-click Interactive Demo entry (GET redirect from Landing page / direct URLs).
 */
export async function GET(req: Request) {
  try {
    await authenticateDemoSession();
    const { searchParams } = new URL(req.url);
    const nextPath = searchParams.get("next");
    const safeNext =
      nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
        ? nextPath
        : "/dashboard/candidates";
    return NextResponse.redirect(new URL(safeNext, req.url));
  } catch {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}
