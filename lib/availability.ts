import { prisma } from "@/lib/prisma";
import { getBookingBufferMinutes, getReservationSettings } from "@/lib/settings";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import type { Vehicle, VehicleCategory, Location } from "@prisma/client";

export type SearchParams = {
  pickupLocationName: string;
  pickupDate: string;
  pickupTime: string;
  returnDate: string;
  returnTime: string;
};

export type AvailableVehicle = Vehicle & {
  category: VehicleCategory;
  location: Location;
};

export type UnavailableVehicle = {
  vehicle: AvailableVehicle;
  // Single conflicting booking that blocks this vehicle for the window
  conflictingFrom: Date;
  conflictingTo: Date;
};

export type AvailabilityResult = {
  available: AvailableVehicle[];
  unavailable: UnavailableVehicle[];
};

export async function findAvailableVehicles(sp: SearchParams): Promise<AvailabilityResult> {
  const empty: AvailabilityResult = { available: [], unavailable: [] };

  const pickupAt = nzDateTimeToUtc(sp.pickupDate, sp.pickupTime);
  const returnAt = nzDateTimeToUtc(sp.returnDate, sp.returnTime);
  if (returnAt <= pickupAt) return empty;

  const location = await prisma.location.findFirst({
    where: { name: sp.pickupLocationName, active: true },
  });
  if (!location) return empty;

  const candidates = await prisma.vehicle.findMany({
    where: {
      locationId: location.id,
      archived: false,
      status: "Available",
    },
    include: { category: true, location: true },
    orderBy: { dailyRate: "asc" },
  });
  if (candidates.length === 0) return empty;

  const ids = candidates.map((v) => v.id);
  const now = new Date();
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(pickupAt.getTime() - bufferMs);
  const expandedReturn = new Date(returnAt.getTime() + bufferMs);
  const { strictReservationMode } = await getReservationSettings();

  const statusFilter = strictReservationMode
    ? {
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
      }
    : { status: { in: ["Confirmed", "Hired", "Returned", "Closed"] } };

  const overlappingBookings = await prisma.booking.findMany({
    where: {
      vehicleId: { in: ids },
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
        statusFilter,
      ],
    },
    select: { vehicleId: true, pickupDate: true, returnDate: true },
  });

  // Map vehicle -> first conflicting booking (for display)
  const conflictMap = new Map<string, { from: Date; to: Date }>();
  for (const b of overlappingBookings) {
    if (!b.vehicleId) continue;
    if (!conflictMap.has(b.vehicleId)) {
      conflictMap.set(b.vehicleId, { from: b.pickupDate, to: b.returnDate });
    }
  }

  // Maintenance blocks also make a vehicle unavailable - but we don't surface
  // these to customers (internal maintenance is not their concern). We just
  // hide them from both lists.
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
  const blockedIds = new Set(overlappingBlocks.map((b) => b.vehicleId));

  const available: AvailableVehicle[] = [];
  const unavailable: UnavailableVehicle[] = [];

  for (const vehicle of candidates) {
    if (blockedIds.has(vehicle.id)) continue; // maintenance - hidden entirely
    const conflict = conflictMap.get(vehicle.id);
    if (conflict) {
      unavailable.push({
        vehicle,
        conflictingFrom: conflict.from,
        conflictingTo: conflict.to,
      });
    } else {
      available.push(vehicle);
    }
  }

  return { available, unavailable };
}
