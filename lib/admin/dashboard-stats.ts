import { prisma } from "@/lib/prisma";
import { nzDayRange, nzWeekStart, nzMonthStart } from "./nz-range";
import { fmtNZ } from "@/lib/nz-time";
import { computeDays } from "@/lib/pricing";

export type DashboardStats = Awaited<ReturnType<typeof getDashboardStats>>;

export async function getDashboardStats() {
  const { start: todayStart, end: tomorrowStart } = nzDayRange();
  const weekStart = nzWeekStart();
  const monthStart = nzMonthStart();
  const now = new Date();
  const next7Days = new Date(todayStart.getTime() + 7 * 86_400_000);
  const next30Days = new Date(todayStart.getTime() + 30 * 86_400_000);
  const next365Days = new Date(todayStart.getTime() + 365 * 86_400_000);

  const [
    revenueToday,
    revenueWtd,
    revenueMtd,
    futureNextWeek,
    futureNextMonth,
    futureNext365Days,
    activeBookings,
    todaysPickupsRaw,
    todaysReturnsRaw,
    vehicleCounts,
    pendingInquiries,
    complianceVehicles,
    latestReviews,
    recentActivity,
    bookingsInNext7Days,
  ] = await Promise.all([
    prisma.payment.aggregate({
      where: { status: "succeeded", createdAt: { gte: todayStart, lt: tomorrowStart } },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: "succeeded", createdAt: { gte: weekStart } },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: "succeeded", createdAt: { gte: monthStart } },
      _sum: { amount: true },
    }),
    prisma.booking.aggregate({
      where: {
        status: { in: ["Reserved", "Confirmed", "Hired"] },
        pickupDate: { gte: todayStart, lt: next7Days },
      },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),
    prisma.booking.aggregate({
      where: {
        status: { in: ["Reserved", "Confirmed", "Hired"] },
        pickupDate: { gte: todayStart, lt: next30Days },
      },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),
    prisma.booking.aggregate({
      where: {
        status: { in: ["Reserved", "Confirmed", "Hired"] },
        pickupDate: { gte: todayStart, lt: next365Days },
      },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),
    prisma.booking.count({
      where: { status: { in: ["Confirmed", "Hired"] } },
    }),
    prisma.booking.findMany({
      where: {
        pickupDate: { gte: todayStart, lt: tomorrowStart },
        status: { in: ["Confirmed", "Hired"] },
      },
      include: { vehicle: true, pickupLocation: true },
      orderBy: { pickupDate: "asc" },
    }),
    prisma.booking.findMany({
      where: {
        returnDate: { gte: todayStart, lt: tomorrowStart },
        status: { in: ["Confirmed", "Hired"] },
      },
      include: { vehicle: true, returnLocation: true },
      orderBy: { returnDate: "asc" },
    }),
    prisma.vehicle.groupBy({
      by: ["status"],
      where: { archived: false },
      _count: { _all: true },
    }),
    prisma.lead.count({ where: { status: "New" } }),
    prisma.vehicle.findMany({
      where: {
        archived: false,
        OR: [
          { wofExpiry: { lte: next30Days } },
          { regoExpiry: { lte: next30Days } },
          { serviceDueDate: { lte: next30Days } },
        ],
      },
      select: {
        id: true,
        rego: true,
        make: true,
        model: true,
        wofExpiry: true,
        regoExpiry: true,
        serviceDueDate: true,
      },
    }),
    prisma.review.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { firstName: true, lastName: true } },
        vehicle: { select: { make: true, model: true } },
      },
    }),
    prisma.auditLog.findMany({
      take: 15,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { email: true } } },
    }),
    prisma.booking.count({
      where: {
        status: { in: ["Confirmed", "Hired"] },
        AND: [
          { pickupDate: { lt: next7Days } },
          { returnDate: { gt: todayStart } },
        ],
      },
    }),
  ]);

  const statusMap = new Map(vehicleCounts.map((v) => [v.status, v._count._all]));
  const vehiclesAvailable = statusMap.get("Available") ?? 0;
  const vehiclesOnHire = statusMap.get("Hired") ?? 0;
  const vehiclesInMaintenance = statusMap.get("Maintenance") ?? 0;
  const vehiclesRetired = statusMap.get("Retired") ?? 0;
  const activeFleet = vehiclesAvailable + vehiclesOnHire;
  const utilisationPct = activeFleet > 0 ? Math.round((vehiclesOnHire / activeFleet) * 100) : 0;

  const complianceAlerts = complianceVehicles.flatMap((v) => {
    const alerts: Array<{
      vehicleId: string; rego: string; make: string; model: string;
      alertType: "WOF" | "Rego" | "Service";
      expiryDate: Date; daysUntil: number;
      severity: "urgent" | "warning" | "info";
    }> = [];

    const addAlert = (type: "WOF" | "Rego" | "Service", date: Date | null) => {
      if (!date) return;
      const daysUntil = Math.floor((date.getTime() - now.getTime()) / 86_400_000);
      if (daysUntil > 30) return;
      const severity: "urgent" | "warning" | "info" =
        daysUntil < 0 ? "urgent" : daysUntil <= 7 ? "urgent" : daysUntil <= 14 ? "warning" : "info";
      alerts.push({
        vehicleId: v.id, rego: v.rego, make: v.make, model: v.model,
        alertType: type, expiryDate: date, daysUntil, severity,
      });
    };
    addAlert("WOF", v.wofExpiry);
    addAlert("Rego", v.regoExpiry);
    addAlert("Service", v.serviceDueDate);
    return alerts;
  }).sort((a, b) => a.daysUntil - b.daysUntil);

  return {
    revenue: {
      today: revenueToday._sum.amount ?? 0,
      wtd: revenueWtd._sum.amount ?? 0,
      mtd: revenueMtd._sum.amount ?? 0,
      nextWeek: futureNextWeek._sum.totalAmount ?? 0,
      nextWeekCount: futureNextWeek._count._all,
      nextMonth: futureNextMonth._sum.totalAmount ?? 0,
      nextMonthCount: futureNextMonth._count._all,
      next365Days: futureNext365Days._sum.totalAmount ?? 0,
      next365DaysCount: futureNext365Days._count._all,
    },
    counts: {
      activeBookings,
      todaysPickups: todaysPickupsRaw.length,
      todaysReturns: todaysReturnsRaw.length,
      vehiclesAvailable,
      vehiclesOnHire,
      vehiclesInMaintenance,
      vehiclesRetired,
      pendingInquiries,
      bookingsInNext7Days,
    },
    utilisationPct,
    complianceAlerts,
    todayPickups: todaysPickupsRaw.map((b) => ({
      id: b.id,
      reference: b.reference,
      customerName: b.guestName ?? "Guest",
      customerPhone: b.guestPhone,
      vehicleRego: b.vehicle?.rego ?? null,
      vehicleName: b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : "Unallocated",
      pickupAt: b.pickupDate,
      returnAt: b.returnDate,
      pickupDateLabel: fmtNZ(b.pickupDate),
      returnDateLabel: fmtNZ(b.returnDate),
      days: computeDays(b.pickupDate, b.returnDate),
      pickupTime: b.pickupTime,
      returnTime: b.returnTime,
      location: b.pickupLocation.name,
      status: b.status,
    })),
    todayReturns: todaysReturnsRaw.map((b) => {
      const returnAt = b.returnDate;
      const isLate = returnAt < now && b.status !== "Returned" && b.status !== "Closed";
      return {
        id: b.id,
        reference: b.reference,
        customerName: b.guestName ?? "Guest",
        customerPhone: b.guestPhone,
        vehicleRego: b.vehicle?.rego ?? null,
        vehicleName: b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : "Unallocated",
        pickupAt: b.pickupDate,
        pickupDateLabel: fmtNZ(b.pickupDate),
        returnAt,
        returnDateLabel: fmtNZ(b.returnDate),
        days: computeDays(b.pickupDate, b.returnDate),
        pickupTime: b.pickupTime,
        returnTime: b.returnTime,
        location: b.returnLocation.name,
        status: b.status,
        isLate,
      };
    }),
    latestReviews: latestReviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      customerName: `${r.customer.firstName} ${r.customer.lastName}`.trim(),
      vehicleName: r.vehicle ? `${r.vehicle.make} ${r.vehicle.model}` : null,
      status: r.status,
      createdAt: r.createdAt,
    })),
    recentActivity: recentActivity.map((a) => ({
      id: a.id,
      action: a.action,
      entity: a.entity,
      entityId: a.entityId,
      userEmail: a.user?.email ?? null,
      createdAt: a.createdAt,
    })),
  };
}
