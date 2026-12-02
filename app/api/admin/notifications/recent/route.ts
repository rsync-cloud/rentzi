import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";
import { syncOverdueNotificationsForUser } from "@/lib/admin/sync-overdue-notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRead();
  if (!auth.ok) return NextResponse.json({ items: [], unread: 0 }, { status: 401 });

  await syncOverdueNotificationsForUser(auth.user.id);

  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.notification.count({
      where: { userId: auth.user.id, read: false },
    }),
  ]);

  return NextResponse.json({
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      read: n.read,
      createdAt: n.createdAt.toISOString(),
    })),
    unread,
  });
}
