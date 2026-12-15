"use server";

import { redirect } from "next/navigation";
import { getActiveSession, revokeAllUserSessions } from "@/lib/auth/session";

export async function signOutAllDevicesAction(): Promise<{ ok: boolean; error?: string }> {
  const session = await getActiveSession();
  if (!session) return { ok: false, error: "Not signed in." };
  await revokeAllUserSessions(session.id);
  redirect("/login");
}
