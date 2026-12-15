import { NextResponse, type NextRequest } from "next/server";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { randomHex, sha256Hex } from "@/lib/auth/crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip = await getClientIp(req.headers);
    const limit = await checkRateLimit(`auth-forgot:${ip}`, 5, 900_000);
    if (!limit.ok) {
      return NextResponse.json({ error: "Too many reset requests. Try again shortly." }, { status: 429 });
    }

    const body = await req.json().catch(() => null) as { email?: string; after?: string } | null;
    const email = (body?.email ?? "").trim().toLowerCase();
    const after = body?.after === "admin" ? "admin" : "customer";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const profile = await prisma.profile.findUnique({
      where: { email },
      select: { id: true, email: true, deletedAt: true },
    });

    if (profile && !profile.deletedAt && process.env.RESEND_API_KEY) {
      const rawToken = randomHex(24);
      const tokenHash = await sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await prisma.authToken.create({
        data: {
          userId: profile.id,
          email: profile.email,
          tokenHash,
          purpose: "password_reset",
          expiresAt,
        },
      });

      const origin = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}&after=${after}`;
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: process.env.EMAIL_FROM || "Rentzi <noreply@rentzi.co.nz>",
        to: profile.email,
        subject: "Reset your Rentzi password",
        html: `<p>Click below to reset your Rentzi password (expires in 15 minutes):</p><p><a href="${resetUrl}">Reset Password</a></p>`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[forgot-password]", err);
    return NextResponse.json({ ok: true });
  }
}
