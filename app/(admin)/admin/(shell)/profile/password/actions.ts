"use server";

import { revalidatePath } from "next/cache";
import { getActiveSession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { newPasswordSchema } from "@/lib/validations/password";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  isFirst: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const session = await getActiveSession();
    if (!session) {
      return {
        ok: false,
        error: "Session expired. Please use the invite link again or sign in.",
      };
    }

    if (!input.isFirst && (!input.currentPassword || input.currentPassword.length === 0)) {
      return { ok: false, error: "Current password is required." };
    }

    const parsedPw = newPasswordSchema.safeParse(input.newPassword);
    if (!parsedPw.success) {
      return {
        ok: false,
        error: parsedPw.error.issues.map((i) => i.message).join(". "),
      };
    }

    if (input.newPassword !== input.confirmPassword) {
      return { ok: false, error: "New passwords do not match." };
    }

    if (!input.isFirst && input.currentPassword === input.newPassword) {
      return {
        ok: false,
        error: "New password must be different from your current password.",
      };
    }

    const profile = await prisma.profile.findUnique({
      where: { id: session.id },
      select: { id: true, role: true, passwordHash: true },
    });
    if (!profile) return { ok: false, error: "Account not found." };

    if (!input.isFirst) {
      const ok = await verifyPassword(input.currentPassword, profile.passwordHash);
      if (!ok) {
        return { ok: false, error: "Current password is incorrect." };
      }
    }

    const passwordHash = await hashPassword(input.newPassword);
    await prisma.profile.update({
      where: { id: profile.id },
      data: { passwordHash },
    });

    if (profile.role !== "customer") {
      await writeAuditLog({
        userId: profile.id,
        action: "profile.password_change",
        entity: "Profile",
        entityId: profile.id,
      });
    }

    revalidatePath("/admin/profile");
    return { ok: true };
  } catch (err) {
    console.error("[profile/password] failed:", err);
    return {
      ok: false,
      error: "Unable to complete password update right now. Please try again.",
    };
  }
}
