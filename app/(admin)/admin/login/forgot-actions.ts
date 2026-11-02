"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";

export async function requestAdminPasswordReset(
  email: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const h = await headers();
  const ip = await getClientIp(h);

  // 3 attempts per 15 min per IP - tighter than login to prevent email bombing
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

  // Always respond "ok" to prevent email enumeration (attacker can't tell
  // whether the email exists as a staff account)
  try {
    // Build redirect URL from the actual request origin so the verifier
    // cookie and the callback are on the same host
    const host = h.get("host") ?? "localhost:3000";
    const proto = h.get("x-forwarded-proto") ?? "http";
    const origin = `${proto}://${host}`;

    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/reset-password?after=admin")}`,
    });

    await writeAuditLog({
      userId: null,
      action: "auth.admin_forgot_requested",
      entity: "Auth",
      entityId: trimmed.slice(0, 254),
      after: { ip },
    });
  } catch (e) {
    console.error("[admin-forgot] reset request failed:", e);
    // Still return ok - prevents email enumeration
  }

  return { ok: true };
}