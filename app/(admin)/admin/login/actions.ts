"use server";

import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/crypto";
import { createSessionForUser, setSessionCookie } from "@/lib/auth/session";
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

  const trimmedEmail = email.trim().toLowerCase();
  const profile = await prisma.profile.findUnique({
    where: { email: trimmedEmail },
    select: { id: true, email: true, role: true, passwordHash: true, deletedAt: true },
  });

  if (!profile || profile.deletedAt || !(await verifyPassword(password, profile.passwordHash))) {
    await writeAuditLog({
      userId: null,
      action: "auth.admin_login_failed",
      entity: "Auth",
      entityId: trimmedEmail.slice(0, 254),
      after: { ip, reason: "invalid_credentials" },
    });
    return { ok: false, error: "Invalid email or password." };
  }

  if (!isAdminRole(profile.role)) {
    await writeAuditLog({
      userId: null,
      action: "auth.admin_login_rejected",
      entity: "Auth",
      entityId: trimmedEmail.slice(0, 254),
      after: { ip, reason: "not_admin", actualRole: profile.role },
    });
    return {
      ok: false,
      error: "This account is a customer account, not a staff account. Please use /login.",
    };
  }

  const { signedCookie, expiresAt } = await createSessionForUser({
    userId: profile.id,
    mfaLevel: "aal1",
    userAgent: h.get("user-agent"),
    ipAddress: ip,
  });
  await setSessionCookie(signedCookie, expiresAt);

  await writeAuditLog({
    userId: profile.id,
    action: "auth.admin_login_success",
    entity: "Auth",
    entityId: trimmedEmail.slice(0, 254),
    after: { ip, role: profile.role },
  });

  return { ok: true, role: profile.role };
}
