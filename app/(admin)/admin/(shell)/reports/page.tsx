export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guard";
import { getReportsData, type ReportGroupBy } from "@/lib/admin/reports-data";
import { nzTodayString } from "@/lib/admin/nz-range";
import { formatNZD } from "@/lib/format";
import { ReportsFilters } from "@/components/admin/reports-filters";
import { ReportsExportButton } from "@/components/admin/reports-export-button";
import { FieldHint } from "@/components/ui/field-hint";

export const metadata = { title: "Reports" };

const DAY_MS = 86_400_000;

function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

function daysBetween(fromIso: string, toIsoStr: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIsoStr.split("-").map(Number);
  const from = Date.UTC(fy, fm - 1, fd);
  const to = Date.UTC(ty, tm - 1, td);
  return Math.max(1, Math.round((to - from) / DAY_MS) + 1);
}

type PresetId = "7d" | "30d" | "90d" | "mtd" | "qtd" | "ytd";

function getPresetRange(preset: PresetId, todayIso: string): { from: string; to: string } {
  const [y, m] = todayIso.split("-").map(Number);

  if (preset === "7d") {
    return { from: addDaysIso(todayIso, -6), to: todayIso };
  }
  if (preset === "30d") {
    return { from: addDaysIso(todayIso, -29), to: todayIso };
  }
  if (preset === "90d") {
    return { from: addDaysIso(todayIso, -89), to: todayIso };
  }
  if (preset === "mtd") {
    return { from: toIso(new Date(Date.UTC(y, m - 1, 1))), to: todayIso };
  }
  if (preset === "qtd") {
    const quarterStartMonth = Math.floor((m - 1) / 3) * 3;
    return { from: toIso(new Date(Date.UTC(y, quarterStartMonth, 1))), to: todayIso };
  }
  if (preset === "ytd") {
    return { from: toIso(new Date(Date.UTC(y, 0, 1))), to: todayIso };
  }
  return { from: addDaysIso(todayIso, -29), to: todayIso };
}

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    groupBy?: string;
    preset?: string;
  }>;
}) {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) {
    redirect(
      auth.reason === "unauthenticated"
        ? "/admin/login"
        : auth.reason === "mfa_required"
          ? "/admin/mfa"
          : "/admin",
    );
  }

  const sp = await searchParams;
  const todayIso = nzTodayString();

  let fromIso: string;
  let toIsoStr: string;
  const preset = sp.preset as PresetId | undefined;

  if (preset && ["7d", "30d", "90d", "mtd", "qtd", "ytd"].includes(preset)) {
    const range = getPresetRange(preset, todayIso);
    fromIso = range.from;
    toIsoStr = range.to;
  } else if (sp.from && sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) {
    fromIso = sp.from;
    toIsoStr = sp.to;
  } else {
    fromIso = addDaysIso(todayIso, -29);
    toIsoStr = todayIso;
  }

  if (fromIso > toIsoStr) {
    const tmp = fromIso;
    fromIso = toIsoStr;
    toIsoStr = tmp;
  }

  const groupBy: ReportGroupBy = (["day", "week", "month"].includes(sp.groupBy ?? "")
    ? sp.groupBy
    : "day") as ReportGroupBy;

  const periodDays = daysBetween(fromIso, toIsoStr);
  const prevFrom = addDaysIso(fromIso, -periodDays);
  const prevTo = addDaysIso(fromIso, -1);

  const [data, previous] = await Promise.all([
    getReportsData({ fromIso, toIso: toIsoStr, groupBy }),
    getReportsData({ fromIso: prevFrom, toIso: prevTo, groupBy }),
  ]);

  const maxRevenueOverTime = Math.max(1, ...data.revenueOverTime.map((r) => r.revenue));
  const maxVehicleRevenue = Math.max(1, ...data.allVehicles.map((v) => v.revenue));
  const maxCategoryRevenue = Math.max(1, ...data.byCategory.map((c) => c.revenue));
  const maxVehicleExpense = Math.max(1, ...data.vehicleExpenses.map((v) => v.expense));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">FINANCE &amp; FLEET ANALYTICS</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Reports
          </h1>
          <p className="mt-1 text-sm text-stone">
            {fromIso} to {toIsoStr} ({periodDays} day{periodDays === 1 ? "" : "s"})
          </p>
        </div>
        <ReportsExportButton fromIso={fromIso} toIso={toIsoStr} groupBy={groupBy} />
      </header>

      <ReportsFilters fromIso={fromIso} toIso={toIsoStr} />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Total revenue"
          value={formatNZD(data.metrics.totalRevenue)}
          tooltip="Sum of succeeded payments in the selected period."
          delta={pctChange(data.metrics.totalRevenue, previous.metrics.totalRevenue)}
          better="higher"
        />
        <Metric
          label="Refunds issued"
          value={formatNZD(data.metrics.totalRefunds)}
          tooltip="Total refunds recorded in the selected period."
          variant="negative"
          delta={pctChange(data.metrics.totalRefunds, previous.metrics.totalRefunds)}
          better="lower"
        />
        <Metric
          label="Net revenue"
          value={formatNZD(data.metrics.netRevenue)}
          tooltip="Total revenue minus refunds issued in the selected period."
          delta={pctChange(data.metrics.netRevenue, previous.metrics.netRevenue)}
          better="higher"
        />
        <Metric
          label="Vehicle expenses"
          value={formatNZD(data.metrics.totalVehicleExpense)}
          tooltip="Total maintenance, service, inspection, and damage record costs in this period."
          variant="negative"
          delta={pctChange(data.metrics.totalVehicleExpense, previous.metrics.totalVehicleExpense)}
          better="lower"
        />
        <Metric
          label="Bookings"
          value={String(data.metrics.bookingCount)}
          tooltip="Non-cancelled bookings created in the selected period."
          delta={pctChange(data.metrics.bookingCount, previous.metrics.bookingCount)}
          better="higher"
        />
        <Metric
          label="Rental days"
          value={String(data.metrics.rentalDays)}
          tooltip="Total booked days across active bookings (minimum 1 day per booking)."
          delta={pctChange(data.metrics.rentalDays, previous.metrics.rentalDays)}
          better="higher"
        />
        <Metric
          label="ADR"
          value={formatNZD(data.metrics.adr)}
          tooltip="Average Daily Rate: total revenue divided by rental days."
          hint="Average daily rate"
          delta={pctChange(data.metrics.adr, previous.metrics.adr)}
          better="higher"
        />
        <Metric
          label="Avg booking value"
          value={formatNZD(data.metrics.avgBookingValue)}
          tooltip="Total revenue divided by non-cancelled bookings count."
          delta={pctChange(data.metrics.avgBookingValue, previous.metrics.avgBookingValue)}
          better="higher"
        />
        <Metric
          label="RevPAV"
          value={formatNZD(data.metrics.revPav)}
          tooltip="Revenue per available vehicle-day: total revenue divided by (active vehicles × period days)."
          hint={`Rev / ${data.metrics.activeVehicleCount} active vehicles x ${data.range.periodDays} days`}
          delta={pctChange(data.metrics.revPav, previous.metrics.revPav)}
          better="higher"
        />
        <Metric
          label="Utilisation"
          value={`${data.metrics.utilisationPct}%`}
          tooltip="Booked rental days divided by total available vehicle-days (active vehicles × period days), capped at 100%."
          delta={pctChange(data.metrics.utilisationPct, previous.metrics.utilisationPct)}
          better="higher"
        />
        <Metric
          label="Cancellations"
          value={String(data.metrics.cancelledCount)}
          tooltip="Bookings cancelled in the selected period and their total booking value."
          hint={`Value ${formatNZD(data.metrics.cancelledValue)}`}
          delta={pctChange(data.metrics.cancelledCount, previous.metrics.cancelledCount)}
          better="lower"
        />
      </section>

      <Section
        title="REVENUE OVER TIME"
        hint={`Grouped by ${groupBy}`}
        tooltip="Succeeded payment totals bucketed by day, week, or month."
      >
        {data.revenueOverTime.length === 0 ? (
          <p className="text-sm text-stone">No revenue in this period.</p>
        ) : (
          <div className="space-y-1.5">
            {data.revenueOverTime.map((r) => (
              <div key={r.period} className="flex items-center gap-3 text-sm">
                <span className="price-mono w-24 shrink-0 text-xs text-stone">{r.period}</span>
                <div className="flex-1">
                  <div
                    className="h-5 rounded-full bg-rust/80"
                    style={{
                      width: `${(r.revenue / maxRevenueOverTime) * 100}%`,
                      minWidth: r.revenue > 0 ? "6px" : "0",
                    }}
                  />
                </div>
                <span className="price-mono w-28 shrink-0 text-right text-xs font-semibold text-ink">
                  {formatNZD(r.revenue)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section
        title="TOP 10 VEHICLES BY REVENUE"
        hint={`${data.topVehicles.length} shown`}
        tooltip="Top 10 vehicles ranked by revenue in this period, with rental days and utilisation (% of period days)."
      >
        {data.topVehicles.length === 0 ? (
          <p className="text-sm text-stone">No vehicles or bookings in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fog text-[11px] font-semibold uppercase tracking-wider text-stone">
                  <th className="pb-2 text-left">Rego</th>
                  <th className="pb-2 text-left">Vehicle</th>
                  <th className="pb-2 text-right">Bookings</th>
                  <th className="pb-2 text-right">Rental days</th>
                  <th className="pb-2 text-right">Utilisation</th>
                  <th className="pb-2 text-right">Revenue</th>
                  <th className="pb-2 pl-3 text-left">Relative</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fog/70">
                {data.topVehicles.map((v) => (
                  <tr key={v.id} className="transition-colors hover:bg-bone/30">
                    <td className="py-2 price-mono text-xs font-semibold text-ink">{v.rego}</td>
                    <td className="py-2 text-ink">
                      {v.make} {v.model}
                    </td>
                    <td className="py-2 text-right text-xs text-stone">{v.bookings}</td>
                    <td className="py-2 text-right price-mono text-xs text-stone">{v.rentalDays}d</td>
                    <td className="py-2 text-right price-mono text-xs font-semibold text-ink">
                      {v.utilisationPct}%
                    </td>
                    <td className="py-2 text-right price-mono text-xs font-semibold text-ink">
                      {formatNZD(v.revenue)}
                    </td>
                    <td className="py-2 pl-3">
                      <div
                        className="h-3 rounded-full bg-emerald-600/70"
                        style={{ width: `${(v.revenue / maxVehicleRevenue) * 100}%` }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section
        title="ALL VEHICLES REVENUE & UTILISATION"
        hint={`${data.allVehicles.length} active vehicles`}
        tooltip="Complete active fleet list (not capped at 10), showing bookings, rental days, utilisation %, and revenue."
      >
        {data.allVehicles.length === 0 ? (
          <p className="text-sm text-stone">No active vehicles found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fog text-[11px] font-semibold uppercase tracking-wider text-stone">
                  <th className="pb-2 text-left">Rego</th>
                  <th className="pb-2 text-left">Vehicle</th>
                  <th className="pb-2 text-left">Category</th>
                  <th className="pb-2 text-right">Bookings</th>
                  <th className="pb-2 text-right">Rental days</th>
                  <th className="pb-2 text-right">Utilisation</th>
                  <th className="pb-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fog/70">
                {data.allVehicles.map((v) => (
                  <tr key={v.id} className="transition-colors hover:bg-bone/30">
                    <td className="py-2 price-mono text-xs font-semibold text-ink">{v.rego}</td>
                    <td className="py-2 text-ink">
                      {v.make} {v.model}
                    </td>
                    <td className="py-2 text-xs text-stone">{v.categoryName}</td>
                    <td className="py-2 text-right text-xs text-stone">{v.bookings}</td>
                    <td className="py-2 text-right price-mono text-xs text-stone">{v.rentalDays}d</td>
                    <td className="py-2 text-right price-mono text-xs font-semibold text-ink">
                      {v.utilisationPct}%
                    </td>
                    <td className="py-2 text-right price-mono text-xs font-semibold text-ink">
                      {formatNZD(v.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section
        title="REVENUE BY CATEGORY"
        hint={`${data.byCategory.length} categories`}
        tooltip="Revenue, bookings, rental days, and category utilisation (rental days ÷ [category vehicles × period days])."
      >
        {data.byCategory.length === 0 ? (
          <p className="text-sm text-stone">No categories found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fog text-[11px] font-semibold uppercase tracking-wider text-stone">
                  <th className="pb-2 text-left">Category</th>
                  <th className="pb-2 text-right">Vehicles</th>
                  <th className="pb-2 text-right">Bookings</th>
                  <th className="pb-2 text-right">Rental days</th>
                  <th className="pb-2 text-right">Utilisation</th>
                  <th className="pb-2 text-right">Revenue</th>
                  <th className="pb-2 pl-3 text-left">Relative</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fog/70">
                {data.byCategory.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-bone/30">
                    <td className="py-2 font-medium text-ink">{c.name}</td>
                    <td className="py-2 text-right text-xs text-stone">{c.vehicleCount}</td>
                    <td className="py-2 text-right text-xs text-stone">{c.bookings}</td>
                    <td className="py-2 text-right price-mono text-xs text-stone">{c.rentalDays}d</td>
                    <td className="py-2 text-right price-mono text-xs font-semibold text-ink">
                      {c.utilisationPct}%
                    </td>
                    <td className="py-2 text-right price-mono text-xs font-semibold text-ink">
                      {formatNZD(c.revenue)}
                    </td>
                    <td className="py-2 pl-3">
                      <div
                        className="h-3 rounded-full bg-bush/70"
                        style={{ width: `${(c.revenue / maxCategoryRevenue) * 100}%` }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section
        title="VEHICLE EXPENSE REPORT"
        hint={`Total: ${formatNZD(data.metrics.totalVehicleExpense)}`}
        tooltip="Logged maintenance, servicing, inspection, and damage expenses per vehicle during the selected dates, alongside revenue and net margin."
      >
        {data.vehicleExpenses.length === 0 ? (
          <p className="text-sm text-stone">No vehicle expenses recorded in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-fog text-[11px] font-semibold uppercase tracking-wider text-stone">
                  <th className="pb-2 text-left">Rego</th>
                  <th className="pb-2 text-left">Vehicle</th>
                  <th className="pb-2 text-right">Records</th>
                  <th className="pb-2 text-right">Revenue</th>
                  <th className="pb-2 text-right">Expense</th>
                  <th className="pb-2 text-right">Net margin</th>
                  <th className="pb-2 pl-3 text-left">Expense share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fog/70">
                {data.vehicleExpenses.map((v) => (
                  <tr key={v.id} className="transition-colors hover:bg-bone/30">
                    <td className="py-2 price-mono text-xs font-semibold text-ink">{v.rego}</td>
                    <td className="py-2 text-ink">
                      {v.make} {v.model}
                    </td>
                    <td className="py-2 text-right text-xs text-stone">{v.expenseCount}</td>
                    <td className="py-2 text-right price-mono text-xs text-stone">
                      {formatNZD(v.revenue)}
                    </td>
                    <td className="py-2 text-right price-mono text-xs font-semibold text-rose-800">
                      {formatNZD(v.expense)}
                    </td>
                    <td
                      className={`py-2 text-right price-mono text-xs font-semibold ${
                        v.netMargin >= 0 ? "text-emerald-800" : "text-rose-800"
                      }`}
                    >
                      {formatNZD(v.netMargin)}
                    </td>
                    <td className="py-2 pl-3">
                      <div
                        className="h-3 rounded-full bg-rose-600/70"
                        style={{ width: `${(v.expense / maxVehicleExpense) * 100}%` }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-fog bg-bone/60">
                <tr>
                  <td colSpan={4} className="py-2 text-right text-xs font-semibold uppercase tracking-wider text-stone">
                    Total vehicle expenses
                  </td>
                  <td className="py-2 text-right price-mono text-xs font-bold text-rose-900">
                    {formatNZD(data.metrics.totalVehicleExpense)}
                  </td>
                  <td colSpan={2} className="py-2 pl-3 text-xs text-stone">
                    Across {data.vehicleExpenses.length} vehicle{data.vehicleExpenses.length === 1 ? "" : "s"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Section>

      <p className="text-xs text-stone">
        Notes: ADR = revenue / rental days. RevPAV = revenue / (active vehicles x period days).
        Utilisation = rental days / available vehicle days (clamped to 0–100%).
        Comparison baseline is the immediately preceding period of equal length ({prevFrom} to {prevTo}).
      </p>
    </div>
  );
}

function Metric({
  label,
  value,
  tooltip,
  hint,
  variant,
  delta,
  better,
}: {
  label: string;
  value: string;
  tooltip?: string;
  hint?: string;
  variant?: "negative";
  delta?: number | null;
  better?: "higher" | "lower";
}) {
  let deltaClass = "text-stone";
  let deltaLabel: string | null = null;

  if (delta === null || delta === undefined) {
    deltaLabel = null;
  } else if (delta === 0) {
    deltaLabel = "no change";
    deltaClass = "text-stone";
  } else {
    const abs = Math.abs(delta).toFixed(1);
    const isGood = better === "lower" ? delta < 0 : delta > 0;
    deltaClass = isGood ? "text-emerald-800 font-semibold" : "text-rose-800 font-semibold";
    deltaLabel = `${delta > 0 ? "up" : "down"} ${abs}% vs prev`;
  }

  return (
    <div className="rounded-3xl border border-fog bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-1.5">
        <p className="text-xs font-medium text-stone">{label}</p>
        {tooltip && <FieldHint text={tooltip} />}
      </div>
      <p className={`price-mono mt-2 text-2xl font-semibold ${variant === "negative" ? "text-rose-800" : "text-ink"}`}>
        {value}
      </p>
      {deltaLabel && (
        <p className={`mt-1 text-[11px] ${deltaClass}`}>
          {delta === 0 ? "" : delta! > 0 ? "↑ " : "↓ "}
          {deltaLabel}
        </p>
      )}
      {hint && <p className="mt-1 text-[11px] text-stone">{hint}</p>}
    </div>
  );
}

function Section({
  title,
  hint,
  tooltip,
  children,
}: {
  title: string;
  hint?: string;
  tooltip?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <p className="eyebrow">{title}</p>
          {tooltip && <FieldHint text={tooltip} />}
        </div>
        {hint && <p className="text-[11px] text-stone">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
