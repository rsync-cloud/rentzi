import { prisma } from "@/lib/prisma";
import { getBookingBufferMinutes, getReservationSettings } from "@/lib/settings";

/**
 * Batch 2b-2b: conflict filter respects strictReservationMode.
 * - Confirmed / Hired / Returned / Closed always block.
 * - Reserved blocks ONLY when strictReservationMode = true (and not expired).
 * - Draft never blocks.
 */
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
