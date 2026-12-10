import { prisma } from "@/lib/prisma";

const lastSyncByUser = new Map<string, number>();
const SYNC_COOLDOWN_MS = 3 * 60 * 1000;

export async function syncOverdueNotificationsForUser(userId: string): Promise<void> {
  const nowMs = Date.now();
  const prev = lastSyncByUser.get(userId) ?? 0;
  if (nowMs - prev < SYNC_COOLDOWN_MS) return;
  lastSyncByUser.set(userId, nowMs);

  const now = new Date(nowMs);
  const overdueBookings = await prisma.booking.findMany({
    where: {
      status: { in: ["Hired", "Overdue"] },
      returnDate: { lt: now },
    },
    include: {
      vehicle: { select: { make: true, model: true, rego: true } },
      returnLocation: { select: { name: true } },
    },
    orderBy: { returnDate: "asc" },
    take: 25,
  });

  if (overdueBookings.length === 0) return;

  const links = overdueBookings.map((b) => `/admin/bookings/${b.id}`);
  const existing = await prisma.notification.findMany({
    where: {
      userId,
      type: "return.overdue",
      link: { in: links },
    },
    select: { link: true },
  });
  const existingLinks = new Set(existing.map((e) => e.link).filter(Boolean));

  const toCreate = overdueBookings
    .filter((b) => !existingLinks.has(`/admin/bookings/${b.id}`))
    .map((b) => ({
      userId,
      type: "return.overdue",
      title: `Overdue return: ${b.reference}`,
      body: `${b.vehicle ? `${b.vehicle.make} ${b.vehicle.model} (${b.vehicle.rego})` : "Vehicle"} was due back at ${b.returnLocation.name} (${b.returnTime}).`,
      link: `/admin/bookings/${b.id}`,
      read: false,
    }));

  if (toCreate.length > 0) {
    await prisma.notification.createMany({ data: toCreate });
  }
}
