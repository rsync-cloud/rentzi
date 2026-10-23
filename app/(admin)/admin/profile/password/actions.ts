"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { passwordChangeSchema } from "@/lib/validations/staff";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  isFirst: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return {
      ok: false,
      error: "Session expired. Please use the invite link again or sign in.",
    };
  }

  // Validate FIRST — this is the fix. Previously the re-auth ran before
  // validation, so an empty currentPassword on the isFirst path produced
  // "Current password is incorrect" instead of the real state.
  const parsed = passwordChangeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues.map((i) => i.message).join(". "),
    };
  }
  const d = parsed.data;

  // Re-authenticate only when changing an existing password
  if (!d.isFirst) {
    const signIn = await supabase.auth.signInWithPassword({
      email: user.email,
      password: d.currentPassword ?? "",
    });
    if (signIn.error) {
      return { ok: false, error: "Current password is incorrect." };
    }
  }

  const { error } = await supabase.auth.updateUser({ password: d.newPassword });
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
}
