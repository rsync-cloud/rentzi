import { prisma } from "@/lib/prisma";
import { getBookingBufferMinutes, getReservationSettings } from "@/lib/settings";

async function buildStatusFilter(now: Date) {
  const { strictReservationMode } = await getReservationSettings();
  if (strictReservationMode) {
    return {
      OR: [
        { status: { in: ["Confirmed", "Hired", "Returned", "Closed"] } },
        {
          status: "Reserved",
          OR: [
            { expiresAt: { gt: now } },
            { paymentDueAt: { gt: now } },
            { expiresAt: null, paymentDueAt: null },
          ],
        },
      ],
    };
  }
  return { status: { in: ["Confirmed", "Hired", "Returned", "Closed"] } };
}

export async function hasBookingConflict(args: {
  vehicleId: string;
  pickupAt: Date;
  returnAt: Date;
  excludeBookingId?: string;
}): Promise<boolean> {
  const now = new Date();
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(args.pickupAt.getTime() - bufferMs);
  const expandedReturn = new Date(args.returnAt.getTime() + bufferMs);
  const statusFilter = await buildStatusFilter(now);

  const conflict = await prisma.booking.findFirst({
    where: {
      vehicleId: args.vehicleId,
      ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
        statusFilter,
      ],
    },
    select: { reference: true },
  });

  return !!conflict;
}

export async function findBookingConflict(args: {
  vehicleId: string;
  pickupAt: Date;
  returnAt: Date;
  excludeBookingId?: string;
}): Promise<{ reference: string; isExpiredDraft: boolean } | null> {
  const now = new Date();
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(args.pickupAt.getTime() - bufferMs);
  const expandedReturn = new Date(args.returnAt.getTime() + bufferMs);
  const statusFilter = await buildStatusFilter(now);

  const real = await prisma.booking.findFirst({
    where: {
      vehicleId: args.vehicleId,
      ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
        statusFilter,
      ],
    },
    select: { reference: true },
  });

  if (real) return { reference: real.reference, isExpiredDraft: false };

  const expiredDraft = await prisma.booking.findFirst({
    where: {
      vehicleId: args.vehicleId,
      ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
      status: "Reserved",
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
        { OR: [{ expiresAt: { lt: now } }, { paymentDueAt: { lt: now } }] },
      ],
    },
    select: { reference: true },
  });

  if (expiredDraft) return { reference: expiredDraft.reference, isExpiredDraft: true };

  return null;
}

export async function getCategoryPoolAvailability(args: {
  categoryId: string;
  pickupLocationId: string;
  pickupAt: Date;
  returnAt: Date;
  excludeBookingId?: string;
}): Promise<{
  totalEligibleVehicles: number;
  overlappingBookingsCount: number;
  remainingSlots: number;
}> {
  const now = new Date();
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(args.pickupAt.getTime() - bufferMs);
  const expandedReturn = new Date(args.returnAt.getTime() + bufferMs);
  const statusFilter = await buildStatusFilter(now);

  const vehicles = await prisma.vehicle.findMany({
    where: {
      categoryId: args.categoryId,
      locationId: args.pickupLocationId,
      archived: false,
      status: "Available",
    },
    select: { id: true },
  });

  const vehicleIds = vehicles.map((v) => v.id);
  const [blocks, overlappingBookingsCount] = await Promise.all([
    vehicleIds.length > 0
      ? prisma.vehicleBlock.findMany({
          where: {
            vehicleId: { in: vehicleIds },
            AND: [
              { startDate: { lt: args.returnAt } },
              { endDate: { gt: args.pickupAt } },
            ],
          },
          select: { vehicleId: true },
        })
      : Promise.resolve([]),
    prisma.booking.count({
      where: {
        categoryId: args.categoryId,
        pickupLocationId: args.pickupLocationId,
        ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
        AND: [
          { pickupDate: { lt: expandedReturn } },
          { returnDate: { gt: expandedPickup } },
          statusFilter,
        ],
      },
    }),
  ]);

  const blockedSet = new Set(blocks.map((b) => b.vehicleId));
  const totalEligibleVehicles = vehicles.filter((v) => !blockedSet.has(v.id)).length;
  const remainingSlots = Math.max(0, totalEligibleVehicles - overlappingBookingsCount);

  return {
    totalEligibleVehicles,
    overlappingBookingsCount,
    remainingSlots,
  };
}
