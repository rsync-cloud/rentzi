"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !user.email) {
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

    if (!input.isFirst) {
      const signIn = await supabase.auth.signInWithPassword({
        email: user.email,
        password: input.currentPassword,
      });
      if (signIn.error) {
        return { ok: false, error: "Current password is incorrect." };
      }
    }

    const { error } = await supabase.auth.updateUser({ password: input.newPassword });
    if (error) {
      return { ok: false, error: error.message };
    }

    const profile = await prisma.profile.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    if (profile && profile.role !== "customer") {
      await writeAuditLog({
        userId: user.id,
        action: "profile.password_change",
        entity: "Profile",
        entityId: user.id,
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
