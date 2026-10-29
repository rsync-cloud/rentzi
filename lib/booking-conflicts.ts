import { prisma } from "@/lib/prisma";
import { getBookingBufferMinutes } from "@/lib/settings";

/**
 * Returns true if any booking on `vehicleId` conflicts with `[pickupAt, returnAt)`.
 * Applies the configured buffer on both sides of the requested window - a
 * booking that returns at 9am blocks new pickups until 10am (when buffer = 60).
 * Excludes the current booking and any expired drafts.
 */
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

  const conflict = await prisma.booking.findFirst({
    where: {
      vehicleId: args.vehicleId,
      ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
        {
          OR: [
            { status: { in: ["Confirmed", "Hired", "Returned", "Closed"] } },
            {
              status: "Reserved",
              OR: [{ expiresAt: { gt: now } }, { expiresAt: null }],
            },
          ],
        },
      ],
    },
    select: { reference: true },
  });

  return !!conflict;
}

/**
 * Returns the conflicting booking reference, or null. Also distinguishes
 * expired drafts (which don't block) from active conflicts.
 */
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

  const real = await prisma.booking.findFirst({
    where: {
      vehicleId: args.vehicleId,
      ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
        {
          OR: [
            { status: { in: ["Confirmed", "Hired", "Returned", "Closed"] } },
            {
              status: "Reserved",
              OR: [{ expiresAt: { gt: now } }, { expiresAt: null }],
            },
          ],
        },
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
      expiresAt: { lt: now },
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
      ],
    },
    select: { reference: true },
  });

  if (expiredDraft) return { reference: expiredDraft.reference, isExpiredDraft: true };

  return null;
}
