"use server";

import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function signOutAllAction(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Session expired." };

    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) return { ok: false, error: error.message };

    const profile = await prisma.profile.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    if (profile && profile.role !== "customer") {
      await writeAuditLog({
        userId: user.id,
        action: "profile.sign_out_all",
        entity: "Profile",
        entityId: user.id,
      });
    }

    return { ok: true };
  } catch (err) {
    console.error("[profile/sessions] signOutAllAction failed:", err);
    return { ok: false, error: "Unable to sign out all devices right now." };
  }
}
