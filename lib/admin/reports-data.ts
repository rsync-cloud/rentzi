import { prisma } from "@/lib/prisma";
import { nzDateTimeToUtc } from "@/lib/nz-time";

export type ReportGroupBy = "day" | "week" | "month";

export type ReportRange = {
  fromIso: string;
  toIso: string;
  groupBy: ReportGroupBy;
};

export type VehicleReportRow = {
  id: string;
  rego: string;
  make: string;
  model: string;
  categoryName: string;
  revenue: number;
  bookings: number;
  rentalDays: number;
  utilisationPct: number;
  expense: number;
  expenseCount: number;
  netMargin: number;
};

export type CategoryReportRow = {
  id: string;
  name: string;
  revenue: number;
  bookings: number;
  rentalDays: number;
  vehicleCount: number;
  utilisationPct: number;
};

function clampPct(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(100, Math.round(n));
}

export async function getReportsData(range: ReportRange) {
  const from = nzDateTimeToUtc(range.fromIso, "00:00");
  const to = nzDateTimeToUtc(range.toIso, "23:59");
  const periodMs = Math.max(86_400_000, to.getTime() - from.getTime());
  const periodDays = Math.max(1, Math.ceil(periodMs / 86_400_000));

  const [
    payments,
    refunds,
    bookingsCreated,
    bookingsCancelled,
    vehicles,
    categories,
    maintenanceRecords,
  ] = await Promise.all([
    prisma.payment.findMany({
      where: { status: "succeeded", createdAt: { gte: from, lte: to } },
      include: {
        booking: {
          include: {
            vehicle: { include: { category: true } },
          },
        },
      },
    }),
    prisma.refund.findMany({ where: { createdAt: { gte: from, lte: to } } }),
    prisma.booking.findMany({
      where: { createdAt: { gte: from, lte: to }, status: { not: "Cancelled" } },
      include: {
        vehicle: { include: { category: true } },
      },
    }),
    prisma.booking.findMany({
      where: { cancelledAt: { gte: from, lte: to } },
      select: { totalAmount: true, paidAmount: true },
    }),
    prisma.vehicle.findMany({
      where: { archived: false },
      include: { category: true },
      orderBy: [{ make: "asc" }, { model: "asc" }, { rego: "asc" }],
    }),
    prisma.vehicleCategory.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.maintenanceRecord.findMany({
      where: { date: { gte: from, lte: to } },
      select: { vehicleId: true, cost: true, type: true },
    }),
  ]);

  const activeVehicleCount = vehicles.length;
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
  const utilisationPct = vehicleDays > 0 ? clampPct((rentalDays / vehicleDays) * 100) : 0;

  const buckets = new Map<string, number>();
  for (const p of payments) {
    const key = bucketKey(p.createdAt, range.groupBy);
    buckets.set(key, (buckets.get(key) ?? 0) + p.amount);
  }
  const revenueOverTime = Array.from(buckets.entries())
    .map(([period, revenue]) => ({ period, revenue }))
    .sort((a, b) => a.period.localeCompare(b.period));

  const vehicleStats = new Map<
    string,
    {
      id: string;
      rego: string;
      make: string;
      model: string;
      categoryName: string;
      revenue: number;
      bookings: number;
      rentalDays: number;
      expense: number;
      expenseCount: number;
    }
  >();

  for (const v of vehicles) {
    vehicleStats.set(v.id, {
      id: v.id,
      rego: v.rego,
      make: v.make,
      model: v.model,
      categoryName: v.category?.name ?? "Uncategorised",
      revenue: 0,
      bookings: 0,
      rentalDays: 0,
      expense: 0,
      expenseCount: 0,
    });
  }

  for (const p of payments) {
    const v = p.booking?.vehicle;
    if (!v) continue;
    const cur = vehicleStats.get(v.id) ?? {
      id: v.id,
      rego: v.rego,
      make: v.make,
      model: v.model,
      categoryName: v.category?.name ?? "Uncategorised",
      revenue: 0,
      bookings: 0,
      rentalDays: 0,
      expense: 0,
      expenseCount: 0,
    };
    cur.revenue += p.amount;
    vehicleStats.set(v.id, cur);
  }

  for (const b of bookingsCreated) {
    const v = b.vehicle;
    if (!v) continue;
    const d = Math.max(1, Math.ceil((b.returnDate.getTime() - b.pickupDate.getTime()) / 86_400_000));
    const cur = vehicleStats.get(v.id) ?? {
      id: v.id,
      rego: v.rego,
      make: v.make,
      model: v.model,
      categoryName: v.category?.name ?? "Uncategorised",
      revenue: 0,
      bookings: 0,
      rentalDays: 0,
      expense: 0,
      expenseCount: 0,
    };
    cur.bookings += 1;
    cur.rentalDays += d;
    vehicleStats.set(v.id, cur);
  }

  for (const m of maintenanceRecords) {
    const cur = vehicleStats.get(m.vehicleId);
    if (!cur) continue;
    cur.expense += m.cost ?? 0;
    cur.expenseCount += 1;
  }

  const allVehicles: VehicleReportRow[] = Array.from(vehicleStats.values())
    .map((v) => ({
      ...v,
      utilisationPct: clampPct((v.rentalDays / periodDays) * 100),
      netMargin: v.revenue - v.expense,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.rentalDays - a.rentalDays || a.rego.localeCompare(b.rego));

  const topVehicles: VehicleReportRow[] = allVehicles.slice(0, 10);

  const vehicleExpenses: VehicleReportRow[] = [...allVehicles]
    .filter((v) => v.expense > 0 || v.expenseCount > 0)
    .sort((a, b) => b.expense - a.expense || a.rego.localeCompare(b.rego));

  const totalVehicleExpense = vehicleExpenses.reduce((s, v) => s + v.expense, 0);

  const catMap = new Map<
    string,
    { id: string; name: string; revenue: number; bookings: number; rentalDays: number; vehicleCount: number }
  >();

  for (const c of categories) {
    const vCount = vehicles.filter((v) => v.categoryId === c.id).length;
    catMap.set(c.id, {
      id: c.id,
      name: c.name,
      revenue: 0,
      bookings: 0,
      rentalDays: 0,
      vehicleCount: vCount,
    });
  }

  for (const p of payments) {
    const c = p.booking?.vehicle?.category;
    if (!c) continue;
    const cur = catMap.get(c.id) ?? {
      id: c.id,
      name: c.name,
      revenue: 0,
      bookings: 0,
      rentalDays: 0,
      vehicleCount: 0,
    };
    cur.revenue += p.amount;
    catMap.set(c.id, cur);
  }

  for (const b of bookingsCreated) {
    const c = b.vehicle?.category;
    if (!c) continue;
    const d = Math.max(1, Math.ceil((b.returnDate.getTime() - b.pickupDate.getTime()) / 86_400_000));
    const cur = catMap.get(c.id) ?? {
      id: c.id,
      name: c.name,
      revenue: 0,
      bookings: 0,
      rentalDays: 0,
      vehicleCount: 0,
    };
    cur.bookings += 1;
    cur.rentalDays += d;
    catMap.set(c.id, cur);
  }

  const byCategory: CategoryReportRow[] = Array.from(catMap.values())
    .map((c) => {
      const availDays = c.vehicleCount * periodDays;
      return {
        ...c,
        utilisationPct: availDays > 0 ? clampPct((c.rentalDays / availDays) * 100) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.rentalDays - a.rentalDays || a.name.localeCompare(b.name));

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
      totalVehicleExpense,
    },
    revenueOverTime,
    topVehicles,
    allVehicles,
    byCategory,
    vehicleExpenses,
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
