import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export type StaffRole = "super_admin" | "manager" | "staff" | "read_only";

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
  return profile;
}

export async function requireRole(allowed: StaffRole[]) {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  if (!allowed.includes(profile.role as StaffRole)) return null;
  return profile;
}

export async function requireAdmin() {
  return requireRole(["super_admin", "manager", "staff", "read_only"]);
}

export async function requireWrite() {
  return requireRole(["super_admin", "manager", "staff"]);
}
