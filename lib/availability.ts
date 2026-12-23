import type { CategoryTagDTO } from "@/lib/category-tags";
import { parseStringArray } from "@/lib/json-array";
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
  conflictingFrom: Date;
  conflictingTo: Date;
};

export type AvailabilityResult = {
  available: AvailableVehicle[];
  unavailable: UnavailableVehicle[];
};

export type AvailableCategorySlot = {
  category: VehicleCategory;
  location: Location;
  totalFleetCount: number;
  bookedCount: number;
  availableCount: number;
  effectiveDailyRate: number;
  oneWayEligible: boolean;
  samplePhoto: string | null;
  tag?: string | null;
  tags?: CategoryTagDTO[];
};

export type CategoryAvailabilityResult = {
  available: AvailableCategorySlot[];
  unavailable: AvailableCategorySlot[];
};

export async function buildActiveBookingStatusFilter(now: Date) {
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
    include: {
      category: {
        include: {
          categoryTags: {
            where: { tag: { active: true } },
            orderBy: { sortOrder: "asc" },
            include: { tag: true },
          },
        },
      },
      location: true,
    },
    orderBy: { category: { defaultDailyRate: "asc" } },
  });
  if (candidates.length === 0) return empty;

  const ids = candidates.map((v) => v.id);
  const now = new Date();
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(pickupAt.getTime() - bufferMs);
  const expandedReturn = new Date(returnAt.getTime() + bufferMs);
  const statusFilter = await buildActiveBookingStatusFilter(now);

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

  const conflictMap = new Map<string, { from: Date; to: Date }>();
  for (const b of overlappingBookings) {
    if (!b.vehicleId) continue;
    if (!conflictMap.has(b.vehicleId)) {
      conflictMap.set(b.vehicleId, { from: b.pickupDate, to: b.returnDate });
    }
  }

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
    if (blockedIds.has(vehicle.id)) continue;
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

// Active categories remain bookable even when 0 physical cars are currently free at
// the selected branch so staff can arrange/allocate a vehicle in /admin/bookings/unallocated.
// Only categories with active = false are excluded from customer search/booking.
export async function findAvailableCategories(
  sp: SearchParams,
): Promise<CategoryAvailabilityResult> {
  const empty: CategoryAvailabilityResult = { available: [], unavailable: [] };

  const pickupAt = nzDateTimeToUtc(sp.pickupDate, sp.pickupTime);
  const returnAt = nzDateTimeToUtc(sp.returnDate, sp.returnTime);
  if (returnAt <= pickupAt) return empty;

  const location = await prisma.location.findFirst({
    where: { name: sp.pickupLocationName, active: true },
  });
  if (!location) return empty;

  const [categories, branchVehicles] = await Promise.all([
    prisma.vehicleCategory.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.vehicle.findMany({
      where: {
        locationId: location.id,
        archived: false,
        status: "Available",
      },
      select: {
        id: true,
        categoryId: true,
        oneWayEligible: true,
        photos: true,
      },
    }),
  ]);

  if (categories.length === 0) return empty;

  const vehicleIds = branchVehicles.map((v) => v.id);
  const now = new Date();
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(pickupAt.getTime() - bufferMs);
  const expandedReturn = new Date(returnAt.getTime() + bufferMs);
  const statusFilter = await buildActiveBookingStatusFilter(now);

  const [overlappingBlocks, overlappingCategoryBookings] = await Promise.all([
    vehicleIds.length > 0
      ? prisma.vehicleBlock.findMany({
          where: {
            vehicleId: { in: vehicleIds },
            AND: [
              { startDate: { lt: returnAt } },
              { endDate: { gt: pickupAt } },
            ],
          },
          select: { vehicleId: true },
        })
      : Promise.resolve([]),
    prisma.booking.findMany({
      where: {
        pickupLocationId: location.id,
        categoryId: { in: categories.map((c) => c.id) },
        AND: [
          { pickupDate: { lt: expandedReturn } },
          { returnDate: { gt: expandedPickup } },
          statusFilter,
        ],
      },
      select: { id: true, categoryId: true, vehicleId: true },
    }),
  ]);

  const blockedVehicleIds = new Set(overlappingBlocks.map((b) => b.vehicleId));

  const eligibleVehiclesByCategory = new Map<string, typeof branchVehicles>();
  for (const v of branchVehicles) {
    if (blockedVehicleIds.has(v.id)) continue;
    const list = eligibleVehiclesByCategory.get(v.categoryId) ?? [];
    list.push(v);
    eligibleVehiclesByCategory.set(v.categoryId, list);
  }

  const bookingCountByCategory = new Map<string, number>();
  for (const b of overlappingCategoryBookings) {
    bookingCountByCategory.set(b.categoryId, (bookingCountByCategory.get(b.categoryId) ?? 0) + 1);
  }

  const available: AvailableCategorySlot[] = [];

  for (const category of categories) {
    const pool = eligibleVehiclesByCategory.get(category.id) ?? [];
    const totalFleetCount = pool.length;
    const bookedCount = bookingCountByCategory.get(category.id) ?? 0;
    const availableCount = Math.max(0, totalFleetCount - bookedCount);

    const effectiveDailyRate = category.defaultDailyRate;

    const oneWayEligible =
      pool.length > 0
        ? pool.some((v) => v.oneWayEligible) || category.oneWayEligible
        : category.oneWayEligible;

    const catImgs = parseStringArray(category.images);
    const firstVehPhoto = pool
      .map((v) => parseStringArray(v.photos)[0])
      .find((p): p is string => Boolean(p));
    const samplePhoto =
      category.coverImage ||
      catImgs[0] ||
      firstVehPhoto ||
      null;

    available.push({
      category,
      location,
      totalFleetCount,
      bookedCount,
      availableCount,
      effectiveDailyRate,
      oneWayEligible,
      samplePhoto,
      tag: category.tag ?? "NONE",
      tags: ((category as { categoryTags?: Array<{ tag?: { id: string; key: string; label: string; bgColor: string; textColor: string; badgeClass: string | null; sortOrder: number; active: boolean } | null }> }).categoryTags ?? [])
        .map((ct) => ct.tag)
        .filter((t): t is NonNullable<typeof t> => Boolean(t && t.active)),
    });
  }

  return { available, unavailable: [] };
}
