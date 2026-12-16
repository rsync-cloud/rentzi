import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/crypto";
import { createSessionForUser, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip = await getClientIp(req.headers);
    const limit = await checkRateLimit(`auth-login:${ip}`, 10, 900_000);
    if (!limit.ok) {
      return NextResponse.json({ error: "Too many sign-in attempts. Try again shortly." }, { status: 429 });
    }

    const body = await req.json().catch(() => null) as { email?: string; password?: string } | null;
    const email = (body?.email ?? "").trim().toLowerCase();
    const password = body?.password ?? "";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const profile = await prisma.profile.findUnique({
      where: { email },
      select: { id: true, email: true, role: true, passwordHash: true, deletedAt: true },
    });

    if (!profile || profile.deletedAt || !(await verifyPassword(password, profile.passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const pendingVerify = await prisma.authToken.findFirst({
      where: { userId: profile.id, purpose: "email_verify", usedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true },
    });
    if (pendingVerify) {
      return NextResponse.json(
        { error: "Please verify your email address using the link sent to your inbox before signing in." },
        { status: 403 },
      );
    }

    const { signedCookie, expiresAt } = await createSessionForUser({
      userId: profile.id,
      mfaLevel: "aal1",
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
    });

    const res = NextResponse.json({
      ok: true,
      user: { id: profile.id, email: profile.email, role: profile.role },
    });
    res.cookies.set(SESSION_COOKIE_NAME, signedCookie, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      expires: expiresAt,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign-in failed." },
      { status: 500 },
    );
  }
}
