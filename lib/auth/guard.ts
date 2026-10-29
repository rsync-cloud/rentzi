import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export type StaffRole = "super_admin" | "manager" | "staff" | "read_only";

const WRITE_ROLES: StaffRole[] = ["super_admin", "manager", "staff"];

export type AuthResult =
  | { ok: true; user: { id: string; email: string }; role: StaffRole }
  | { ok: false; reason: "unauthenticated" | "forbidden" | "mfa_required"; redirectTo?: string };

export async function getCurrentUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

export async function getCurrentProfile() {
  const user = await getCurrentUser();
  if (!user) return null;
  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, role: true },
  });
  if (!profile) return null;
  return { ...profile, supabaseUserId: user.id };
}

async function mfaOk(): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const hasVerified = (user.factors ?? []).some((f) => f.status === "verified");
  if (!hasVerified) return true; // no MFA enrolled → allow
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return aal?.currentLevel === "aal2";
}

export async function requireRead(): Promise<AuthResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, reason: "unauthenticated" };
  if (![...WRITE_ROLES, "read_only"].includes(profile.role as StaffRole)) {
    return { ok: false, reason: "forbidden" };
  }
  return {
    ok: true,
    user: { id: profile.id, email: profile.email },
    role: profile.role as StaffRole,
  };
}

export async function requireWrite(): Promise<AuthResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, reason: "unauthenticated" };
  if (!WRITE_ROLES.includes(profile.role as StaffRole)) {
    return { ok: false, reason: "forbidden" };
  }
  const ok = await mfaOk();
  if (!ok) return { ok: false, reason: "mfa_required", redirectTo: "/admin/mfa" };
  return {
    ok: true,
    user: { id: profile.id, email: profile.email },
    role: profile.role as StaffRole,
  };
}

export async function requireRole(allowed: StaffRole[]): Promise<AuthResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, reason: "unauthenticated" };
  if (!allowed.includes(profile.role as StaffRole)) {
    return { ok: false, reason: "forbidden" };
  }
  const ok = await mfaOk();
  if (!ok) return { ok: false, reason: "mfa_required", redirectTo: "/admin/mfa" };
  return {
    ok: true,
    user: { id: profile.id, email: profile.email },
    role: profile.role as StaffRole,
  };
}

export async function requireSuperAdmin(): Promise<AuthResult> {
  const result = await requireWrite();
  if (!result.ok) return result;
  if (result.role !== "super_admin") return { ok: false, reason: "forbidden" };
  return result;
}

export async function requireAdmin(): Promise<AuthResult> {
  return requireRead();
}
