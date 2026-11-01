"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";

const ADMIN_ROLES = ["super_admin", "manager", "staff", "read_only"] as const;
type AdminRole = (typeof ADMIN_ROLES)[number];

function isAdminRole(role: string | null | undefined): role is AdminRole {
  return typeof role === "string" && (ADMIN_ROLES as readonly string[]).includes(role);
}

export async function adminLogin(
  email: string,
  password: string,
): Promise<{ ok: true; role: AdminRole } | { ok: false; error: string }> {
  const h = await headers();
  const ip = await getClientIp(h);

  // 5 attempts per 15 minutes per IP. Covers password guessing + TOTP brute force.
  const limit = await checkRateLimit(`admin-login:${ip}`, 5, 900_000);
  if (!limit.ok) {
    await writeAuditLog({
      userId: null,
      action: "auth.admin_login_blocked",
      entity: "Auth",
      entityId: email.toLowerCase().slice(0, 254),
      after: { ip, reason: "rate_limit_exceeded" },
    });
    return {
      ok: false,
      error: "Too many login attempts. Try again in a few minutes.",
    };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    await writeAuditLog({
      userId: null,
      action: "auth.admin_login_failed",
      entity: "Auth",
      entityId: email.toLowerCase().slice(0, 254),
      after: { ip, reason: signInError.message },
    });
    return { ok: false, error: signInError.message };
  }

  // Role check - must be admin (not a customer)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    await supabase.auth.signOut();
    return { ok: false, error: "Could not verify account. Please try again." };
  }

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { role: true },
  });

  if (!profile || !isAdminRole(profile.role)) {
    await supabase.auth.signOut();
    await writeAuditLog({
      userId: null,
      action: "auth.admin_login_rejected",
      entity: "Auth",
      entityId: email.toLowerCase().slice(0, 254),
      after: { ip, reason: "not_admin", actualRole: profile?.role ?? null },
    });
    return {
      ok: false,
      error: "This account is a customer account, not a staff account. Please use /login.",
    };
  }

  await writeAuditLog({
    userId: user.id,
    action: "auth.admin_login_success",
    entity: "Auth",
    entityId: email.toLowerCase().slice(0, 254),
    after: { ip, role: profile.role },
  });

  return { ok: true, role: profile.role };
}
