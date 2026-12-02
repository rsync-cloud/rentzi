"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";
import { syncOverdueNotificationsForUser } from "@/lib/admin/sync-overdue-notifications";

export async function markNotificationRead(id: string): Promise<{ ok: boolean }> {
  const auth = await requireRead();
  if (!auth.ok) return { ok: false };

  await prisma.notification.updateMany({
    where: { id, userId: auth.user.id, read: false },
    data: { read: true },
  });
  revalidatePath("/admin/notifications");
  return { ok: true };
}

export async function markAllNotificationsRead(): Promise<{ ok: boolean }> {
  const auth = await requireRead();
  if (!auth.ok) return { ok: false };

  await syncOverdueNotificationsForUser(auth.user.id);
  await prisma.notification.updateMany({
    where: { userId: auth.user.id, read: false },
    data: { read: true },
  });
  revalidatePath("/admin/notifications");
  return { ok: true };
}
