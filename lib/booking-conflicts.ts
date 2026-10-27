import { prisma } from "@/lib/prisma";

/**
 * Returns true if any booking on `vehicleId` conflicts with `[pickupAt, returnAt)`.
 * Excludes the current booking (`excludeBookingId`) and any expired drafts.
 *
 * Uses the SAME filter as the availability engine so /search and /payment
 * agree on what "available" means.
 */
export async function hasBookingConflict(args: {
  vehicleId: string;
  pickupAt: Date;
  returnAt: Date;
  excludeBookingId?: string;
}): Promise<boolean> {
  const now = new Date();

  const conflict = await prisma.booking.findFirst({
    where: {
      vehicleId: args.vehicleId,
      ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
      AND: [
        { pickupDate: { lt: args.returnAt } },
        { returnDate: { gt: args.pickupAt } },
        {
          OR: [
            // Real bookings — always block
            { status: { in: ["Confirmed", "Hired", "Returned", "Closed"] } },
            // Drafts — only block if they haven't expired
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
 * Returns the conflicting booking's reference for diagnostics, or null.
 */
export async function findBookingConflict(args: {
  vehicleId: string;
  pickupAt: Date;
  returnAt: Date;
  excludeBookingId?: string;
}): Promise<{ reference: string; isExpiredDraft: boolean } | null> {
  const now = new Date();

  // First check for a real (non-expired) conflict
  const real = await prisma.booking.findFirst({
    where: {
      vehicleId: args.vehicleId,
      ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
      AND: [
        { pickupDate: { lt: args.returnAt } },
        { returnDate: { gt: args.pickupAt } },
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

  // If nothing real, check if there's only an expired draft (for better messaging)
  const expiredDraft = await prisma.booking.findFirst({
    where: {
      vehicleId: args.vehicleId,
      ...(args.excludeBookingId ? { id: { not: args.excludeBookingId } } : {}),
      status: "Reserved",
      expiresAt: { lt: now },
      AND: [
        { pickupDate: { lt: args.returnAt } },
        { returnDate: { gt: args.pickupAt } },
      ],
    },
    select: { reference: true },
  });

  if (expiredDraft) return { reference: expiredDraft.reference, isExpiredDraft: true };

  return null;
}
