import { prisma } from "@/lib/prisma";
import { nzDateTimeToUtc } from "@/lib/nz-time";

// Calendar shows operational work only. Drafts (pre-payment, often abandoned)
// and Cancelled (dead) are excluded by default. Caller can still request them
// explicitly if needed for auditing.
export const CALENDAR_DEFAULT_STATUSES = [
  "Reserved",
  "Confirmed",
  "Hired",
  "Overdue",
  "Returned",
  "Closed",
] as const;

export type CalendarStatus = (typeof CALENDAR_DEFAULT_STATUSES)[number];

export type CalendarBooking = {
  id: string;
  reference: string;
  status: string;
  vehicleId: string | null;
  vehicleRego: string | null;
  customerName: string;
  pickupDateIso: string;
  returnDateIso: string;
  pickupTime: string;
  returnTime: string;
  totalAmount: number;
  paymentStatus: string;
  paidAmount: number;
  refundedAmount: number;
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
  statuses?: string[];
}) {
  const rangeStart = nzDateTimeToUtc(args.rangeStartIso, "00:00");
  const rangeEnd = nzDateTimeToUtc(args.rangeEndIso, "23:59");

  const allowedStatuses = args.statuses && args.statuses.length > 0
    ? Array.from(new Set([...args.statuses, ...(args.statuses.includes("Hired") ? ["Overdue"] : [])]))
    : [...CALENDAR_DEFAULT_STATUSES];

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
        status: { in: allowedStatuses },
        AND: [
          { pickupDate: { lte: rangeEnd } },
          { returnDate: { gte: rangeStart } },
        ],
      },
      include: {
        vehicle: true,
        refunds: { select: { amount: true } },
      },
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

  const now = new Date();
  const calendarBookings: CalendarBooking[] = bookings
    .filter((b) => b.vehicleId && vehicleIds.has(b.vehicleId))
    .map((b) => {
      const refundedAmount = b.refunds.reduce((s, r) => s + r.amount, 0);
      const effectiveStatus =
        b.status === "Hired" && b.returnDate < now ? "Overdue" : b.status;
      return {
        id: b.id,
        reference: b.reference,
        status: effectiveStatus,
        vehicleId: b.vehicleId,
        vehicleRego: b.vehicle?.rego ?? null,
        customerName: b.guestName ?? "Guest",
        pickupDateIso: toNzIsoDate(b.pickupDate),
        returnDateIso: toNzIsoDate(b.returnDate),
        pickupTime: b.pickupTime,
        returnTime: b.returnTime,
        totalAmount: b.totalAmount,
        paymentStatus: b.paymentStatus,
        paidAmount: b.paidAmount,
        refundedAmount,
      };
    });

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
