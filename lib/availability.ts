import { prisma } from "@/lib/prisma";
import { getBookingBufferMinutes } from "@/lib/settings";
import { nzDateTimeToUtc } from "@/lib/nz-time";

export type SearchParams = {
  pickupLocationName: string;
  pickupDate: string;
  pickupTime: string;
  returnDate: string;
  returnTime: string;
};

export async function findAvailableVehicles(sp: SearchParams) {
  const pickupAt = nzDateTimeToUtc(sp.pickupDate, sp.pickupTime);
  const returnAt = nzDateTimeToUtc(sp.returnDate, sp.returnTime);

  if (returnAt <= pickupAt) return [];

  const location = await prisma.location.findFirst({
    where: { name: sp.pickupLocationName, active: true },
  });
  if (!location) return [];

  const candidates = await prisma.vehicle.findMany({
    where: {
      locationId: location.id,
      archived: false,
      status: "Available",
    },
    include: { category: true, location: true },
    orderBy: { dailyRate: "asc" },
  });

  if (candidates.length === 0) return [];

  const ids = candidates.map((v) => v.id);
  const now = new Date();

  // A booking blocks a vehicle if:
  //  - dates overlap, AND
  //  - it's a live booking (Confirmed/Hired/Returned/Closed), OR
  //    it's a Reserved draft that hasn't expired
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(pickupAt.getTime() - bufferMs);
  const expandedReturn = new Date(returnAt.getTime() + bufferMs);

  const overlappingBookings = await prisma.booking.findMany({
    where: {
      vehicleId: { in: ids },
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
    select: { vehicleId: true },
  });

  const busyVehicleIds = new Set(
    overlappingBookings.map((b) => b.vehicleId).filter((id): id is string => !!id),
  );

  const overlappingBlocks = await prisma.vehicleBlock.findMany({
    where: {
      vehicleId: { in: ids },
      AND: [
        { startDate: { lt: returnAt } },
        { endDate: { gt: pickupAt } },
      ],
    },
    select: { vehicleId: true },
  });
  for (const b of overlappingBlocks) busyVehicleIds.add(b.vehicleId);

  return candidates.filter((v) => !busyVehicleIds.has(v.id));
}
