"use server";

import { headers } from "next/headers";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { randomHex, sha256Hex } from "@/lib/auth/crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";

export async function requestAdminPasswordReset(
  email: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const h = await headers();
  const ip = await getClientIp(h);

  const limit = await checkRateLimit(`admin-forgot:${ip}`, 3, 900_000);
  if (!limit.ok) {
    await writeAuditLog({
      userId: null,
      action: "auth.admin_forgot_blocked",
      entity: "Auth",
      entityId: email.toLowerCase().slice(0, 254),
      after: { ip, reason: "rate_limit_exceeded" },
    });
    return { ok: false, error: "Too many requests. Try again in a few minutes." };
  }

  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes("@")) {
    return { ok: false, error: "Enter a valid email address." };
  }

  try {
    const profile = await prisma.profile.findUnique({
      where: { email: trimmed },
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

      const host = h.get("host") ?? "rentzi.co.nz";
      const proto = h.get("x-forwarded-proto") ?? "https";
      const origin = process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`;
      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}&after=admin`;

      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: process.env.EMAIL_FROM || "Rentzi <noreply@rentzi.co.nz>",
        to: profile.email,
        subject: "Reset your Rentzi staff password",
        html: `<p>Click below to reset your password (expires in 15 minutes):</p><p><a href="${resetUrl}">Reset Password</a></p>`,
      });
    }

    await writeAuditLog({
      userId: null,
      action: "auth.admin_forgot_requested",
      entity: "Auth",
      entityId: trimmed.slice(0, 254),
      after: { ip },
    });
  } catch (e) {
    console.error("[admin-forgot] reset request failed:", e);
  }

  return { ok: true };
}
