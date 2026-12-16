import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/auth/crypto";
import { createSessionForUser, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const token = (url.searchParams.get("token") ?? "").trim();
  const rawNext = url.searchParams.get("next") ?? "/account/welcome";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/account/welcome";

  if (!token) {
    return NextResponse.redirect(new URL("/login?error=missing_token", url.origin));
  }

  try {
    const tokenHash = await sha256Hex(token);
    const record = await prisma.authToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, email: true, role: true, deletedAt: true } } },
    });

    if (
      !record ||
      record.purpose !== "email_verify" ||
      record.usedAt ||
      record.expiresAt.getTime() <= Date.now() ||
      !record.user ||
      record.user.deletedAt
    ) {
      return NextResponse.redirect(new URL("/login?error=otp_expired", url.origin));
    }

    await prisma.authToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    const ip = await getClientIp(request.headers);
    const { signedCookie, expiresAt } = await createSessionForUser({
      userId: record.user.id,
      mfaLevel: "aal1",
      userAgent: request.headers.get("user-agent"),
      ipAddress: ip,
    });

    const res = NextResponse.redirect(new URL(safeNext, url.origin));
    res.cookies.set(SESSION_COOKIE_NAME, signedCookie, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      expires: expiresAt,
    });
    return res;
  } catch (err) {
    console.error("[verify-email] failed:", err);
    return NextResponse.redirect(new URL("/login?error=verification_failed", url.origin));
  }
}
