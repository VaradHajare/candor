import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { recordAuditLog } from "@/lib/webhooks";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`login:${getClientIp(req)}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many sign-in attempts. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          include: { org: true },
          take: 1,
        },
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const membership = user.memberships[0];
    if (!membership) {
      return NextResponse.json(
        { error: "No organization membership found for this account." },
        { status: 403 }
      );
    }

    await setSessionCookie({
      userId: user.id,
      orgId: membership.orgId,
      role: membership.role,
      email: user.email,
      name: user.name,
    });

    await recordAuditLog({
      orgId: membership.orgId,
      actorId: user.id,
      actorEmail: user.email,
      action: "auth.login",
      targetType: "User",
      targetId: user.id,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: membership.role,
        orgName: membership.org.name,
        orgSlug: membership.org.slug,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
