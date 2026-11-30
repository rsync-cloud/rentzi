import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRead();
  if (!auth.ok) return NextResponse.json({ items: [], unread: 0 }, { status: 401 });

  const now = new Date();
  const [items, unread, overdueBookings] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.notification.count({
      where: { userId: auth.user.id, read: false },
    }),
    prisma.booking.findMany({
      where: {
        status: { in: ["Hired", "Overdue"] },
        returnDate: { lt: now },
      },
      include: {
        vehicle: { select: { make: true, model: true, rego: true } },
        returnLocation: { select: { name: true } },
      },
      orderBy: { returnDate: "asc" },
      take: 5,
    }),
  ]);

  const overdueAlerts = overdueBookings.map((b) => ({
    id: `overdue-return-${b.id}`,
    type: "return.overdue",
    title: `Overdue return: ${b.reference}`,
    body: `${b.vehicle ? `${b.vehicle.make} ${b.vehicle.model} (${b.vehicle.rego})` : "Vehicle"} was due back at ${b.returnLocation.name} (${b.returnTime}).`,
    link: `/admin/bookings/${b.id}`,
    read: false,
    createdAt: b.returnDate.toISOString(),
  }));

  const combinedItems = [...overdueAlerts, ...items.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    link: n.link,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
  }))].slice(0, 10);

  return NextResponse.json({
    items: combinedItems,
    unread: unread + overdueAlerts.length,
  });
}
