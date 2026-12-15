import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/crypto";
import { createSessionForUser, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { newPasswordSchema } from "@/lib/validations/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip = await getClientIp(req.headers);
    const limit = await checkRateLimit(`auth-signup:${ip}`, 10, 900_000);
    if (!limit.ok) {
      return NextResponse.json({ error: "Too many sign-up attempts. Try again shortly." }, { status: 429 });
    }

    const body = await req.json().catch(() => null) as { email?: string; password?: string } | null;
    const email = (body?.email ?? "").trim().toLowerCase();
    const password = body?.password ?? "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const pwCheck = newPasswordSchema.safeParse(password);
    if (!pwCheck.success) {
      return NextResponse.json(
        { error: pwCheck.error.issues[0]?.message ?? "Password does not meet requirements." },
        { status: 400 },
      );
    }

    const existing = await prisma.profile.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const profile = await prisma.profile.create({
      data: {
        email,
        passwordHash,
        role: "customer",
      },
      select: { id: true, email: true, role: true },
    });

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
      { error: err instanceof Error ? err.message : "Account creation failed." },
      { status: 500 },
    );
  }
}
