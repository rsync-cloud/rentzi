import { prisma } from "@/lib/prisma";
import { nzDateTimeToUtc } from "@/lib/nz-time";

export type CalendarBooking = {
  id: string;
  reference: string;
  status: string;
  vehicleId: string | null;
  vehicleRego: string | null;
  customerName: string;
  pickupDateIso: string;
  returnDateIso: string;
  totalAmount: number;
};

export type CalendarVehicle = {
  id: string;
  rego: string;
  make: string;
  model: string;
  category: { name: string };
  location: { id: string; name: string };
  status: string;
};

export type CalendarBlock = {
  id: string;
  vehicleId: string;
  startDateIso: string;
  endDateIso: string;
  reason: string;
};

export async function getCalendarData(args: {
  rangeStartIso: string;
  rangeEndIso: string;
  locationId?: string;
  categoryId?: string;
}) {
  const rangeStart = nzDateTimeToUtc(args.rangeStartIso, "00:00");
  const rangeEnd = nzDateTimeToUtc(args.rangeEndIso, "23:59");

  const [vehicles, bookings, blocks] = await Promise.all([
    prisma.vehicle.findMany({
      where: {
        archived: false,
        ...(args.locationId ? { locationId: args.locationId } : {}),
        ...(args.categoryId ? { categoryId: args.categoryId } : {}),
      },
      include: { category: true, location: true },
      orderBy: [{ location: { name: "asc" } }, { rego: "asc" }],
    }),
    prisma.booking.findMany({
      where: {
        status: { notIn: ["Cancelled"] },
        AND: [
          { pickupDate: { lte: rangeEnd } },
          { returnDate: { gte: rangeStart } },
        ],
      },
      include: { vehicle: true },
      orderBy: { pickupDate: "asc" },
    }),
    prisma.vehicleBlock.findMany({
      where: {
        AND: [
          { startDate: { lte: rangeEnd } },
          { endDate: { gte: rangeStart } },
        ],
      },
    }),
  ]);

  const calendarVehicles: CalendarVehicle[] = vehicles.map((v) => ({
    id: v.id,
    rego: v.rego,
    make: v.make,
    model: v.model,
    category: { name: v.category.name },
    location: { id: v.location.id, name: v.location.name },
    status: v.status,
  }));

  const vehicleIds = new Set(calendarVehicles.map((v) => v.id));

  const calendarBookings: CalendarBooking[] = bookings
    .filter((b) => b.vehicleId && vehicleIds.has(b.vehicleId))
    .map((b) => ({
      id: b.id,
      reference: b.reference,
      status: b.status,
      vehicleId: b.vehicleId,
      vehicleRego: b.vehicle?.rego ?? null,
      customerName: b.guestName ?? "Guest",
      pickupDateIso: toNzIsoDate(b.pickupDate),
      returnDateIso: toNzIsoDate(b.returnDate),
      totalAmount: b.totalAmount,
    }));

  const calendarBlocks: CalendarBlock[] = blocks
    .filter((b) => vehicleIds.has(b.vehicleId))
    .map((b) => ({
      id: b.id,
      vehicleId: b.vehicleId,
      startDateIso: toNzIsoDate(b.startDate),
      endDateIso: toNzIsoDate(b.endDate),
      reason: b.reason,
    }));

  return {
    vehicles: calendarVehicles,
    bookings: calendarBookings,
    blocks: calendarBlocks,
  };
}

function toNzIsoDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}
