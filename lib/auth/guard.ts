import { prisma } from "@/lib/prisma";
import { getActiveSession } from "./session";

export type StaffRole = "super_admin" | "manager" | "staff" | "read_only";

const WRITE_ROLES: StaffRole[] = ["super_admin", "manager", "staff"];

export type AuthResult =
  | { ok: true; user: { id: string; email: string }; role: StaffRole }
  | { ok: false; reason: "unauthenticated" | "forbidden" | "mfa_required"; redirectTo?: string };

export async function getCurrentUser() {
  const session = await getActiveSession();
  if (!session) return null;
  return {
    id: session.id,
    email: session.email,
    role: session.role,
    mfaLevel: session.mfaLevel,
  };
}

export async function getCurrentProfile() {
  const session = await getActiveSession();
  if (!session) return null;
  const profile = await prisma.profile.findUnique({
    where: { id: session.id },
    select: { id: true, email: true, role: true, deletedAt: true },
  });
  if (!profile || profile.deletedAt) return null;
  return { ...profile, supabaseUserId: profile.id };
}

async function mfaOk(): Promise<boolean> {
  const session = await getActiveSession();
  if (!session) return false;
  const verifiedFactor = await prisma.mfaFactor.findFirst({
    where: { userId: session.id, verified: true },
    select: { id: true },
  });
  if (!verifiedFactor) return true;
  return session.mfaLevel === "aal2";
}

export async function requireRead(): Promise<AuthResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, reason: "unauthenticated" };
  if (![...WRITE_ROLES, "read_only"].includes(profile.role as StaffRole)) {
    return { ok: false, reason: "forbidden" };
  }
  return { ok: true, user: { id: profile.id, email: profile.email }, role: profile.role as StaffRole };
}

export async function requireWrite(): Promise<AuthResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, reason: "unauthenticated" };
  if (!WRITE_ROLES.includes(profile.role as StaffRole)) {
    return { ok: false, reason: "forbidden" };
  }
  const ok = await mfaOk();
  if (!ok) return { ok: false, reason: "mfa_required", redirectTo: "/admin/mfa" };
  return { ok: true, user: { id: profile.id, email: profile.email }, role: profile.role as StaffRole };
}

export async function requireRole(allowed: StaffRole[]): Promise<AuthResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, reason: "unauthenticated" };
  if (!allowed.includes(profile.role as StaffRole)) {
    return { ok: false, reason: "forbidden" };
  }
  const ok = await mfaOk();
  if (!ok) return { ok: false, reason: "mfa_required", redirectTo: "/admin/mfa" };
  return { ok: true, user: { id: profile.id, email: profile.email }, role: profile.role as StaffRole };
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
