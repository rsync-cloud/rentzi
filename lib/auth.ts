import { auth, currentUser } from "@clerk/nextjs/server";

export type StaffRole = "super_admin" | "manager" | "staff" | "read_only";

export async function getCurrentUser() {
  const { userId } = await auth();
  if (!userId) return null;
  return currentUser();
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) return null;

  const role = (user.publicMetadata?.role as StaffRole | undefined) ?? null;
  if (!role) return null;

  return { user, role };
}

export function hasRole(role: StaffRole, allowed: StaffRole[]): boolean {
  return allowed.includes(role);
}
