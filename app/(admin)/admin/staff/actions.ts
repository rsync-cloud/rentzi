"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { inviteStaffSchema, changeRoleSchema } from "@/lib/validations/staff";
import { writeAuditLog } from "@/lib/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function inviteStaffAction(input: {
  email: string; firstName: string; lastName: string; role: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return {
      ok: false,
      error: auth.reason === "mfa_required" ? "MFA verification required." : "Only super admins can invite staff.",
    };
  }

  const parsed = inviteStaffSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  // Check if a Profile exists for this email
  const existing = await prisma.profile.findUnique({ where: { email: d.email } });
  const admin = createSupabaseAdminClient();

  if (existing) {
    // Determine if the Profile is backed by a live auth.users row
    const { data: authData, error: authError } = await admin.auth.admin.getUserById(existing.id);

    if (authError || !authData?.user) {
      // Orphan Profile — auth user no longer exists. Clean up and continue as fresh invite.
      await prisma.staffProfile.deleteMany({ where: { userId: existing.id } });
      await prisma.profile.delete({ where: { id: existing.id } });
      await writeAuditLog({
        userId: auth.user.id,
        action: "staff.cleanup_orphan",
        entity: "Profile",
        entityId: existing.id,
        before: { email: existing.email, role: existing.role },
      });
      // Fall through — no return, continues to invite below
    } else if (existing.role !== "customer") {
      return { ok: false, error: `${d.email} is already an admin user (${existing.role}).` };
    } else {
      // Existing customer with live auth user — promote
      await prisma.profile.update({ where: { id: existing.id }, data: { role: d.role } });
      await prisma.staffProfile.upsert({
        where: { userId: existing.id },
        update: { firstName: d.firstName, lastName: d.lastName, active: true },
        create: { userId: existing.id, firstName: d.firstName, lastName: d.lastName, active: true },
      });

      await writeAuditLog({
        userId: auth.user.id,
        action: "staff.promote",
        entity: "Profile",
        entityId: existing.id,
        before: { role: "customer" },
        after: { role: d.role },
      });

      revalidatePath("/admin/staff");
      return { ok: true };
    }
  }

  // New user — invite via Supabase magic link
  const { data, error } = await admin.auth.admin.inviteUserByEmail(d.email, {
    redirectTo: `${APP_URL}/auth/callback?next=/admin/profile/password?first=true`,
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message ?? "Invite failed." };
  }

  // Trigger `handle_new_user` has created a Profile with role=customer. Upsert to be safe.
  await prisma.profile.upsert({
    where: { id: data.user.id },
    update: { role: d.role },
    create: { id: data.user.id, email: d.email, role: d.role },
  });
  await prisma.staffProfile.create({
    data: { userId: data.user.id, firstName: d.firstName, lastName: d.lastName, active: true },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "staff.invite",
    entity: "Profile",
    entityId: data.user.id,
    after: { email: d.email, role: d.role, firstName: d.firstName, lastName: d.lastName },
  });

  revalidatePath("/admin/staff");
  return { ok: true };
}

export async function changeRoleAction(input: {
  userId: string; role: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return { ok: false, error: auth.reason === "mfa_required" ? "MFA verification required." : "Forbidden." };
  }

  const parsed = changeRoleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  // Prevent demoting yourself out of super_admin if you're the last one
  if (d.userId === auth.user.id && d.role !== "super_admin") {
    const otherSuperAdmins = await prisma.profile.count({
      where: { role: "super_admin", NOT: { id: auth.user.id } },
    });
    if (otherSuperAdmins === 0) {
      return { ok: false, error: "You are the only super admin. Promote someone else first." };
    }
  }

  const before = await prisma.profile.findUnique({ where: { id: d.userId }, select: { role: true } });
  if (!before) return { ok: false, error: "User not found." };

  await prisma.profile.update({ where: { id: d.userId }, data: { role: d.role } });
  await writeAuditLog({
    userId: auth.user.id,
    action: "staff.change_role",
    entity: "Profile",
    entityId: d.userId,
    before,
    after: { role: d.role },
  });

  revalidatePath("/admin/staff");
  revalidatePath(`/admin/staff/${d.userId}`);
  return { ok: true };
}

export async function setStaffActiveAction(input: {
  staffProfileId: string; active: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Forbidden." };

  const staff = await prisma.staffProfile.findUnique({ where: { id: input.staffProfileId } });
  if (!staff) return { ok: false, error: "Staff not found." };

  if (!input.active && staff.userId === auth.user.id) {
    return { ok: false, error: "You cannot deactivate yourself." };
  }

  await prisma.staffProfile.update({ where: { id: input.staffProfileId }, data: { active: input.active } });
  await writeAuditLog({
    userId: auth.user.id,
    action: input.active ? "staff.activate" : "staff.deactivate",
    entity: "StaffProfile",
    entityId: input.staffProfileId,
  });

  revalidatePath("/admin/staff");
  return { ok: true };
}

export async function resetStaffMfaAction(staffProfileId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Forbidden." };

  const staff = await prisma.staffProfile.findUnique({ where: { id: staffProfileId } });
  if (!staff) return { ok: false, error: "Staff not found." };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.getUserById(staff.userId);
  if (error || !data.user) return { ok: false, error: "Could not fetch user." };

  const factors = data.user.factors ?? [];
  for (const f of factors) {
    await admin.auth.admin.mfa.deleteFactor({ userId: staff.userId, id: f.id });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "staff.reset_mfa",
    entity: "StaffProfile",
    entityId: staffProfileId,
    before: { factorCount: factors.length },
    after: { factorCount: 0 },
  });

  revalidatePath(`/admin/staff/${staffProfileId}`);
  return { ok: true };
}
