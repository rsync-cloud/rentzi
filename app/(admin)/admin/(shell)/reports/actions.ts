"use server";

import { requireRole } from "@/lib/auth/guard";
import { getReportsData, type ReportGroupBy } from "@/lib/admin/reports-data";
import { formatNZD } from "@/lib/format";

function csvEscape(v: unknown): string {
  const s = v == null ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportReportsCsvAction(range: {
  fromIso: string;
  toIso: string;
  groupBy: ReportGroupBy;
}): Promise<{ ok: true; csv: string; filename: string } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const data = await getReportsData(range);

  const lines: string[][] = [];
  lines.push(["Ferndrive Revenue Report"]);
  lines.push(["From", range.fromIso, "To", range.toIso, "Group by", range.groupBy]);
  lines.push([]);

  lines.push(["METRICS"]);
  lines.push(["Metric", "Value"]);
  lines.push(["Total revenue (NZD)", formatNZD(data.metrics.totalRevenue)]);
  lines.push(["Refunds issued (NZD)", formatNZD(data.metrics.totalRefunds)]);
  lines.push(["Net revenue (NZD)", formatNZD(data.metrics.netRevenue)]);
  lines.push(["Booking count", String(data.metrics.bookingCount)]);
  lines.push(["Cancelled count", String(data.metrics.cancelledCount)]);
  lines.push(["Cancelled value (NZD)", formatNZD(data.metrics.cancelledValue)]);
  lines.push(["Rental days", String(data.metrics.rentalDays)]);
  lines.push(["ADR (NZD/day)", formatNZD(data.metrics.adr)]);
  lines.push(["Avg booking value (NZD)", formatNZD(data.metrics.avgBookingValue)]);
  lines.push(["RevPAV (NZD/vehicle/day)", formatNZD(data.metrics.revPav)]);
  lines.push(["Fleet utilisation (%)", String(data.metrics.utilisationPct)]);
  lines.push(["Active vehicle count", String(data.metrics.activeVehicleCount)]);
  lines.push([]);

  lines.push(["REVENUE OVER TIME"]);
  lines.push(["Period", "Revenue (NZD)"]);
  for (const r of data.revenueOverTime) {
    lines.push([r.period, formatNZD(r.revenue)]);
  }
  lines.push([]);

  lines.push(["TOP VEHICLES BY REVENUE"]);
  lines.push(["Rego", "Make", "Model", "Bookings", "Revenue (NZD)"]);
  for (const v of data.topVehicles) {
    lines.push([v.rego, v.make, v.model, String(v.bookings), formatNZD(v.revenue)]);
  }
  lines.push([]);

  lines.push(["REVENUE BY CATEGORY"]);
  lines.push(["Category", "Bookings", "Revenue (NZD)"]);
  for (const c of data.byCategory) {
    lines.push([c.name, String(c.bookings), formatNZD(c.revenue)]);
  }

  const csv = lines.map((r) => r.map(csvEscape).join(",")).join("\n");
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  

  lines.push([""]);
  lines.push(["ALL VEHICLES REVENUE", "RENTAL DAYS", "UTILISATION", "EXPENSE"]);
  for (const v of data.allVehicles) {
    lines.push([
      csvCell(v.rego),
      csvCell(`${v.make} ${v.model}`),
      csvCell(v.bookings),
      csvCell(v.rentalDays),
      csvCell(`${v.utilisationPct}%`),
      csvCell((v.revenue / 100).toFixed(2)),
      csvCell((v.expense / 100).toFixed(2)),
    ]);
  }
  lines.push([""]);
  lines.push(["REVENUE BY CATEGORY", "BOOKINGS", "RENTAL DAYS", "UTILISATION", "REVENUE"]);
  for (const c of data.byCategory) {
    lines.push([
      csvCell(c.name),
      csvCell(c.bookings),
      csvCell(c.rentalDays),
      csvCell(`${c.utilisationPct}%`),
      csvCell((c.revenue / 100).toFixed(2)),
    ]);
  }

  return { ok: true, csv, filename: `ferndrive-report-${stamp}.csv` };
}
