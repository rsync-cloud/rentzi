"use server";

import { revalidatePath } from "next/cache";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { randomHex, sha256Hex } from "@/lib/auth/crypto";
import { inviteStaffSchema, changeRoleSchema } from "@/lib/validations/staff";
import { writeAuditLog } from "@/lib/audit";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://rentzi.co.nz";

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
  const emailNorm = d.email.trim().toLowerCase();

  const existing = await prisma.profile.findUnique({ where: { email: emailNorm } });

  if (existing) {
    if (existing.role !== "customer") {
      return { ok: false, error: `${emailNorm} is already an admin user (${existing.role}).` };
    }
    await prisma.profile.update({ where: { id: existing.id }, data: { role: d.role, deletedAt: null } });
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

  const created = await prisma.profile.create({
    data: { email: emailNorm, role: d.role },
  });
  await prisma.staffProfile.create({
    data: { userId: created.id, firstName: d.firstName, lastName: d.lastName, active: true },
  });

  if (process.env.RESEND_API_KEY) {
    const rawToken = randomHex(24);
    const tokenHash = await sha256Hex(rawToken);
    await prisma.authToken.create({
      data: {
        userId: created.id,
        email: emailNorm,
        tokenHash,
        purpose: "password_reset",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    const inviteUrl = `${APP_URL}/reset-password?token=${encodeURIComponent(rawToken)}&after=admin`;
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: process.env.EMAIL_FROM || "Rentzi <noreply@rentzi.co.nz>",
      to: emailNorm,
      subject: "You are invited to Rentzi Admin",
      html: `<p>Set your password to activate your Rentzi staff account:</p><p><a href="${inviteUrl}">Set Password</a></p>`,
    });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "staff.invite",
    entity: "Profile",
    entityId: created.id,
    after: { email: emailNorm, role: d.role, firstName: d.firstName, lastName: d.lastName },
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

  const deleted = await prisma.mfaFactor.deleteMany({ where: { userId: staff.userId } });
  await prisma.staffProfile.updateMany({ where: { userId: staff.userId }, data: { mfaEnabled: false } });

  await writeAuditLog({
    userId: auth.user.id,
    action: "staff.reset_mfa",
    entity: "StaffProfile",
    entityId: staffProfileId,
    before: { factorCount: deleted.count },
    after: { factorCount: 0 },
  });

  revalidatePath(`/admin/staff/${staffProfileId}`);
  return { ok: true };
}
