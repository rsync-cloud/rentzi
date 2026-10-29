import { prisma } from "@/lib/prisma";
import { nzDateTimeToUtc } from "@/lib/nz-time";

export type ReportGroupBy = "day" | "week" | "month";

export type ReportRange = {
  fromIso: string;
  toIso: string;
  groupBy: ReportGroupBy;
};

export async function getReportsData(range: ReportRange) {
  const from = nzDateTimeToUtc(range.fromIso, "00:00");
  const to = nzDateTimeToUtc(range.toIso, "23:59");
  const periodMs = to.getTime() - from.getTime();
  const periodDays = Math.max(1, Math.ceil(periodMs / 86_400_000));

  const [payments, refunds, bookingsCreated, bookingsCancelled, activeVehicleCount] =
    await Promise.all([
      prisma.payment.findMany({
        where: { status: "succeeded", createdAt: { gte: from, lte: to } },
        include: {
          booking: { include: { vehicle: { include: { category: true } } } },
        },
      }),
      prisma.refund.findMany({ where: { createdAt: { gte: from, lte: to } } }),
      prisma.booking.findMany({
        where: { createdAt: { gte: from, lte: to }, status: { not: "Cancelled" } },
        include: { vehicle: { include: { category: true } } },
      }),
      prisma.booking.findMany({
        where: { cancelledAt: { gte: from, lte: to } },
        select: { totalAmount: true, paidAmount: true },
      }),
      prisma.vehicle.count({ where: { archived: false } }),
    ]);

  const totalRevenue = payments.reduce((s, p) => s + p.amount, 0);
  const totalRefunds = refunds.reduce((s, r) => s + r.amount, 0);
  const netRevenue = totalRevenue - totalRefunds;
  const cancelledValue = bookingsCancelled.reduce((s, b) => s + b.totalAmount, 0);

  let rentalDays = 0;
  for (const b of bookingsCreated) {
    const d = Math.max(1, Math.ceil((b.returnDate.getTime() - b.pickupDate.getTime()) / 86_400_000));
    rentalDays += d;
  }

  const adr = rentalDays > 0 ? Math.round(totalRevenue / rentalDays) : 0;
  const avgBookingValue =
    bookingsCreated.length > 0 ? Math.round(totalRevenue / bookingsCreated.length) : 0;
  const vehicleDays = activeVehicleCount * periodDays;
  const revPav = vehicleDays > 0 ? Math.round(totalRevenue / vehicleDays) : 0;
  const utilisationPct =
    vehicleDays > 0 ? Math.min(100, Math.round((rentalDays / vehicleDays) * 100)) : 0;

  const buckets = new Map<string, number>();
  for (const p of payments) {
    const key = bucketKey(p.createdAt, range.groupBy);
    buckets.set(key, (buckets.get(key) ?? 0) + p.amount);
  }
  const revenueOverTime = Array.from(buckets.entries())
    .map(([period, revenue]) => ({ period, revenue }))
    .sort((a, b) => a.period.localeCompare(b.period));

  const vehicleMap = new Map<
    string,
    { rego: string; make: string; model: string; revenue: number; bookings: number }
  >();
  for (const p of payments) {
    const v = p.booking?.vehicle;
    if (!v) continue;
    const cur =
      vehicleMap.get(v.id) ?? { rego: v.rego, make: v.make, model: v.model, revenue: 0, bookings: 0 };
    cur.revenue += p.amount;
    vehicleMap.set(v.id, cur);
  }
  for (const b of bookingsCreated) {
    const v = b.vehicle;
    if (!v) continue;
    const cur =
      vehicleMap.get(v.id) ?? { rego: v.rego, make: v.make, model: v.model, revenue: 0, bookings: 0 };
    cur.bookings += 1;
    vehicleMap.set(v.id, cur);
  }
  const topVehicles = Array.from(vehicleMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const catMap = new Map<string, { name: string; revenue: number; bookings: number }>();
  for (const p of payments) {
    const c = p.booking?.vehicle?.category;
    if (!c) continue;
    const cur = catMap.get(c.id) ?? { name: c.name, revenue: 0, bookings: 0 };
    cur.revenue += p.amount;
    catMap.set(c.id, cur);
  }
  for (const b of bookingsCreated) {
    const c = b.vehicle?.category;
    if (!c) continue;
    const cur = catMap.get(c.id) ?? { name: c.name, revenue: 0, bookings: 0 };
    cur.bookings += 1;
    catMap.set(c.id, cur);
  }
  const byCategory = Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue);

  return {
    range: { ...range, periodDays },
    metrics: {
      totalRevenue,
      totalRefunds,
      netRevenue,
      bookingCount: bookingsCreated.length,
      cancelledCount: bookingsCancelled.length,
      cancelledValue,
      rentalDays,
      adr,
      avgBookingValue,
      revPav,
      utilisationPct,
      activeVehicleCount,
    },
    revenueOverTime,
    topVehicles,
    byCategory,
  };
}

export type ReportsData = Awaited<ReturnType<typeof getReportsData>>;

function bucketKey(date: Date, groupBy: ReportGroupBy): string {
  const nzDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [y, m, d] = nzDateStr.split("-").map(Number);

  if (groupBy === "day") return nzDateStr;

  const nzDate = new Date(Date.UTC(y, m - 1, d));
  if (groupBy === "week") {
    const dow = nzDate.getUTCDay();
    const daysBack = dow === 0 ? 6 : dow - 1;
    nzDate.setUTCDate(nzDate.getUTCDate() - daysBack);
    return nzDate.toISOString().slice(0, 10);
  }
  return `${y}-${String(m).padStart(2, "0")}`;
}
