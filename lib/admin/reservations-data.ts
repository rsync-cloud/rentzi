import { prisma } from "@/lib/prisma";
import { nzDateTimeToUtc, fmtNZ } from "@/lib/nz-time";
import { computeDays } from "@/lib/pricing";

export type ReservationVehicle = {
  id: string;
  rego: string;
  make: string;
  model: string;
  year: number;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  locationId: string;
  locationName: string;
  dailyRate: number;
  status: string;
  transmission: string;
  fuelType: string;
  seats: number;
  doors: number;
  colour: string | null;
  odometer: number;
  wofExpiry: string | null;
  regoExpiry: string | null;
};

export type ReservationItem = {
  id: string;
  reference: string;
  status: string;
  rawStatus: string;
  lifecycle: "past" | "active" | "overdue" | "upcoming" | "cancelled";
  vehicleId: string | null;
  vehicleRego: string | null;
  vehicleName: string;
  categoryName: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  pickupLocationId: string;
  pickupLocationName: string;
  pickupLocationPostcode: string | null;
  returnLocationId: string;
  returnLocationName: string;
  returnLocationPostcode: string | null;
  pickupDateIso: string;
  returnDateIso: string;
  pickupDateLabel: string;
  returnDateLabel: string;
  pickupTime: string;
  returnTime: string;
  days: number;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  paymentStatus: string;
  notesInternal: string | null;
  notesCustomer: string | null;
};

export type ReservationBlock = {
  id: string;
  vehicleId: string;
  startDateIso: string;
  endDateIso: string;
  reason: string;
};

const NZ_POSTCODE_BY_BRANCH: Record<string, string> = {
  hamilton: "3200",
  auckland: "0610",
};

export function resolveBranchPostcode(name: string | null | undefined, postalCode?: string | null): string | null {
  if (postalCode && postalCode.trim()) return postalCode.trim();
  if (!name) return null;
  const lower = name.toLowerCase();
  for (const [key, code] of Object.entries(NZ_POSTCODE_BY_BRANCH)) {
    if (lower.includes(key)) return code;
  }
  return null;
}

function toNzIsoDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export async function getReservationsData(args: {
  rangeStartIso: string;
  rangeEndIso: string;
  inspectDateIso?: string;
}) {
  const now = new Date();
  const startCandidates = [
    nzDateTimeToUtc(args.rangeStartIso, "00:00"),
    new Date(now.getTime() - 60 * 86_400_000),
  ];
  const endCandidates = [
    nzDateTimeToUtc(args.rangeEndIso, "23:59"),
    new Date(now.getTime() + 180 * 86_400_000),
  ];
  if (args.inspectDateIso && /^\d{4}-\d{2}-\d{2}$/.test(args.inspectDateIso)) {
    startCandidates.push(nzDateTimeToUtc(args.inspectDateIso, "00:00"));
    endCandidates.push(nzDateTimeToUtc(args.inspectDateIso, "23:59"));
  }

  const windowStart = new Date(Math.min(...startCandidates.map((d) => d.getTime())));
  const windowEnd = new Date(Math.max(...endCandidates.map((d) => d.getTime())));

  const [vehicles, locations, categories, bookings, blocks] = await Promise.all([
    prisma.vehicle.findMany({
      where: { archived: false },
      include: { category: true, location: true },
      orderBy: [{ make: "asc" }, { model: "asc" }, { rego: "asc" }],
    }),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    }),
    prisma.vehicleCategory.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.booking.findMany({
      where: {
        OR: [
          { status: { not: "Draft" } },
          { status: "Draft", customerId: { not: null } },
        ],
        AND: [
          { pickupDate: { lte: windowEnd } },
          { returnDate: { gte: windowStart } },
        ],
      },
      include: {
        vehicle: true,
        category: true,
        pickupLocation: true,
        returnLocation: true,
        customer: { select: { firstName: true, lastName: true, phone: true } },
        refunds: { select: { amount: true } },
      },
      orderBy: { pickupDate: "asc" },
    }),
    prisma.vehicleBlock.findMany({
      where: {
        AND: [
          { startDate: { lte: windowEnd } },
          { endDate: { gte: windowStart } },
        ],
      },
    }),
  ]);

  const sortedVehicles = [...vehicles].sort((a, b) => {
    const byMake = a.make.localeCompare(b.make, undefined, { sensitivity: "base" });
    if (byMake !== 0) return byMake;
    const byModel = a.model.localeCompare(b.model, undefined, { sensitivity: "base" });
    if (byModel !== 0) return byModel;
    return a.rego.localeCompare(b.rego, undefined, { sensitivity: "base" });
  });

  const mappedVehicles: ReservationVehicle[] = sortedVehicles.map((v) => ({
    id: v.id,
    rego: v.rego,
    make: v.make,
    model: v.model,
    year: v.year,
    categoryId: v.categoryId,
    categoryName: v.category.name,
    categorySlug: v.category.slug,
    locationId: v.locationId,
    locationName: v.location.name,
    dailyRate: v.category.defaultDailyRate,
    status: v.status,
    transmission: v.transmission,
    fuelType: v.fuelType,
    seats: v.seats,
    doors: v.doors,
    colour: v.colour,
    odometer: v.odometer,
    wofExpiry: v.wofExpiry ? v.wofExpiry.toISOString().slice(0, 10) : null,
    regoExpiry: v.regoExpiry ? v.regoExpiry.toISOString().slice(0, 10) : null,
  }));

  const mappedReservations: ReservationItem[] = bookings.map((b) => {
    const refundedAmount = b.refunds.reduce((sum, r) => sum + r.amount, 0);
    const isOverdue = b.status === "Hired" && b.returnDate < now;
    const effectiveStatus = isOverdue ? "Overdue" : b.status;

    let lifecycle: ReservationItem["lifecycle"] = "upcoming";
    if (b.status === "Cancelled") {
      lifecycle = "cancelled";
    } else if (isOverdue) {
      lifecycle = "overdue";
    } else if (b.status === "Hired") {
      lifecycle = "active";
    } else if (b.status === "Returned" || b.status === "Closed") {
      lifecycle = "past";
    } else {
      lifecycle = "upcoming";
    }

    const customerName =
      b.guestName?.trim() ||
      (b.customer ? `${b.customer.firstName} ${b.customer.lastName}`.trim() : "") ||
      "Guest";

    return {
      id: b.id,
      reference: b.reference,
      status: effectiveStatus,
      rawStatus: b.status,
      lifecycle,
      vehicleId: b.vehicleId,
      vehicleRego: b.vehicle?.rego ?? null,
      vehicleName: b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : "Unallocated",
      categoryName: b.category.name,
      customerId: b.customerId,
      customerName,
      customerEmail: b.guestEmail ?? null,
      customerPhone: b.guestPhone ?? b.customer?.phone ?? null,
      pickupLocationId: b.pickupLocationId,
      pickupLocationName: b.pickupLocation.name,
      pickupLocationPostcode: resolveBranchPostcode(b.pickupLocation.name, (b.pickupLocation as { postcode?: string | null }).postcode),
      returnLocationId: b.returnLocationId,
      returnLocationName: b.returnLocation.name,
      returnLocationPostcode: resolveBranchPostcode(b.returnLocation.name, (b.returnLocation as { postcode?: string | null }).postcode),
      pickupDateIso: toNzIsoDate(b.pickupDate),
      returnDateIso: toNzIsoDate(b.returnDate),
      pickupDateLabel: fmtNZ(b.pickupDate),
      returnDateLabel: fmtNZ(b.returnDate),
      pickupTime: b.pickupTime,
      returnTime: b.returnTime,
      days: computeDays(b.pickupDate, b.returnDate),
      totalAmount: b.totalAmount,
      paidAmount: b.paidAmount,
      refundedAmount,
      paymentStatus: b.paymentStatus,
      notesInternal: b.notesInternal,
      notesCustomer: b.notesCustomer,
    };
  });

  const mappedBlocks: ReservationBlock[] = blocks.map((blk) => ({
    id: blk.id,
    vehicleId: blk.vehicleId,
    startDateIso: toNzIsoDate(blk.startDate),
    endDateIso: toNzIsoDate(blk.endDate),
    reason: blk.reason,
  }));

  return {
    vehicles: mappedVehicles,
    locations: locations.map((l) => ({ id: l.id, name: l.name })),
    categories: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    reservations: mappedReservations,
    blocks: mappedBlocks,
  };
}
