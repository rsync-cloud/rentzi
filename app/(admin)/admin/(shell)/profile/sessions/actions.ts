"use server";

import { getActiveSession, revokeAllUserSessions } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function signOutAllAction(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const session = await getActiveSession();
    if (!session) return { ok: false, error: "Session expired." };

    await revokeAllUserSessions(session.id);

    const profile = await prisma.profile.findUnique({
      where: { id: session.id },
      select: { role: true },
    });
    if (profile && profile.role !== "customer") {
      await writeAuditLog({
        userId: session.id,
        action: "profile.sign_out_all",
        entity: "Profile",
        entityId: session.id,
      });
    }

    return { ok: true };
  } catch (err) {
    console.error("[profile/sessions] signOutAllAction failed:", err);
    return { ok: false, error: "Unable to sign out all devices right now." };
  }
}
