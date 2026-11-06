import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";
import { getReportsData, type ReportGroupBy } from "@/lib/admin/reports-data";
import { nzTodayString } from "@/lib/admin/nz-range";
import { formatNZD } from "@/lib/format";
import { ReportsFilters } from "@/components/admin/reports-filters";
import { ReportsExportButton } from "@/components/admin/reports-export-button";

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
  const [y, m, d] = todayIso.split("-").map(Number);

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

  // Defensive: if someone hands us an inverted range (from after to),
  // swap it rather than producing negative periods.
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
  const maxVehicleRevenue = Math.max(1, ...data.topVehicles.map((v) => v.revenue));
  const maxCategoryRevenue = Math.max(1, ...data.byCategory.map((c) => c.revenue));

  function presetHref(p: PresetId): string {
    return `/admin/reports?preset=${p}&groupBy=${groupBy}`;
  }

  const activePreset = preset && ["7d", "30d", "90d", "mtd", "qtd", "ytd"].includes(preset)
    ? preset
    : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">FINANCE</p>
          <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Reports</h1>
          <p className="mt-1 text-sm text-stone">
            {fromIso} to {toIsoStr} ({periodDays} day{periodDays === 1 ? "" : "s"})
            {" - "}
            <span className="text-stone/70">
              comparison: {prevFrom} to {prevTo}
            </span>
          </p>
        </div>
        <ReportsExportButton fromIso={fromIso} toIso={toIsoStr} groupBy={groupBy} />
      </header>

      <ReportsFilters fromIso={fromIso} toIso={toIsoStr} />

      {/* Metrics grid with period comparison */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Total revenue"
          value={formatNZD(data.metrics.totalRevenue)}
          delta={pctChange(data.metrics.totalRevenue, previous.metrics.totalRevenue)}
          better="higher"
        />
        <Metric
          label="Refunds issued"
          value={formatNZD(data.metrics.totalRefunds)}
          variant="negative"
          delta={pctChange(data.metrics.totalRefunds, previous.metrics.totalRefunds)}
          better="lower"
        />
        <Metric
          label="Net revenue"
          value={formatNZD(data.metrics.netRevenue)}
          delta={pctChange(data.metrics.netRevenue, previous.metrics.netRevenue)}
          better="higher"
        />
        <Metric
          label="Bookings"
          value={String(data.metrics.bookingCount)}
          delta={pctChange(data.metrics.bookingCount, previous.metrics.bookingCount)}
          better="higher"
        />
        <Metric
          label="Rental days"
          value={String(data.metrics.rentalDays)}
          delta={pctChange(data.metrics.rentalDays, previous.metrics.rentalDays)}
          better="higher"
        />
        <Metric
          label="ADR"
          value={formatNZD(data.metrics.adr)}
          hint="Average daily rate"
          delta={pctChange(data.metrics.adr, previous.metrics.adr)}
          better="higher"
        />
        <Metric
          label="Avg booking value"
          value={formatNZD(data.metrics.avgBookingValue)}
          delta={pctChange(data.metrics.avgBookingValue, previous.metrics.avgBookingValue)}
          better="higher"
        />
        <Metric
          label="RevPAV"
          value={formatNZD(data.metrics.revPav)}
          hint={`Rev / ${data.metrics.activeVehicleCount} active vehicles x ${data.range.periodDays} days`}
          delta={pctChange(data.metrics.revPav, previous.metrics.revPav)}
          better="higher"
        />
        <Metric
          label="Utilisation"
          value={`${data.metrics.utilisationPct}%`}
          delta={pctChange(data.metrics.utilisationPct, previous.metrics.utilisationPct)}
          better="higher"
          isPercent
        />
        <Metric
          label="Cancellations"
          value={String(data.metrics.cancelledCount)}
          hint={`Value ${formatNZD(data.metrics.cancelledValue)}`}
          delta={pctChange(data.metrics.cancelledCount, previous.metrics.cancelledCount)}
          better="lower"
        />
      </section>

      {/* Revenue over time */}
      <Section title="REVENUE OVER TIME" hint={`Grouped by ${groupBy}`}>
        {data.revenueOverTime.length === 0 ? (
          <p className="text-sm text-stone">No revenue in this period.</p>
        ) : (
          <div className="space-y-1">
            {data.revenueOverTime.map((r) => (
              <div key={r.period} className="flex items-center gap-3 text-sm">
                <span className="price-mono w-24 shrink-0 text-xs text-stone">{r.period}</span>
                <div className="flex-1">
                  <div
                    className="h-5 rounded-sm bg-rust/80"
                    style={{
                      width: `${(r.revenue / maxRevenueOverTime) * 100}%`,
                      minWidth: r.revenue > 0 ? "4px" : "0",
                    }}
                  />
                </div>
                <span className="price-mono w-28 shrink-0 text-right text-xs text-ink">
                  {formatNZD(r.revenue)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Top vehicles */}
      <Section title="TOP 10 VEHICLES BY REVENUE">
        {data.topVehicles.length === 0 ? (
          <p className="text-sm text-stone">No bookings in this period.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-stone">
                <th className="pb-2 text-left">Rego</th>
                <th className="pb-2 text-left">Vehicle</th>
                <th className="pb-2 text-right">Bookings</th>
                <th className="pb-2 text-right">Revenue</th>
                <th className="pb-2 pl-3 text-left">Relative</th>
              </tr>
            </thead>
            <tbody>
              {data.topVehicles.map((v) => (
                <tr key={v.rego} className="border-t border-fog/60">
                  <td className="py-1.5 price-mono text-xs">{v.rego}</td>
                  <td className="py-1.5 text-ink">
                    {v.make} {v.model}
                  </td>
                  <td className="py-1.5 text-right text-stone">{v.bookings}</td>
                  <td className="py-1.5 text-right price-mono text-xs">{formatNZD(v.revenue)}</td>
                  <td className="py-1.5 pl-3">
                    <div
                      className="h-3 rounded-sm bg-success/60"
                      style={{ width: `${(v.revenue / maxVehicleRevenue) * 100}%` }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      {/* By category */}
      <Section title="REVENUE BY CATEGORY">
        {data.byCategory.length === 0 ? (
          <p className="text-sm text-stone">No bookings in this period.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-stone">
                <th className="pb-2 text-left">Category</th>
                <th className="pb-2 text-right">Bookings</th>
                <th className="pb-2 text-right">Revenue</th>
                <th className="pb-2 pl-3 text-left">Relative</th>
              </tr>
            </thead>
            <tbody>
              {data.byCategory.map((c) => (
                <tr key={c.name} className="border-t border-fog/60">
                  <td className="py-1.5 text-ink">{c.name}</td>
                  <td className="py-1.5 text-right text-stone">{c.bookings}</td>
                  <td className="py-1.5 text-right price-mono text-xs">{formatNZD(c.revenue)}</td>
                  <td className="py-1.5 pl-3">
                    <div
                      className="h-3 rounded-sm bg-bush/60"
                      style={{ width: `${(c.revenue / maxCategoryRevenue) * 100}%` }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <p className="text-xs text-stone">
        Notes: ADR = revenue / rental days. RevPAV = revenue / (active vehicles x period days).
        Utilisation = booked vehicle days / available vehicle days.
        Comparison baseline is the immediately preceding period of equal length ({prevFrom} to {prevTo}).
      </p>
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
  variant,
  delta,
  better,
  isPercent = false,
}: {
  label: string;
  value: string;
  hint?: string;
  variant?: "negative";
  delta?: number | null;
  better?: "higher" | "lower";
  isPercent?: boolean;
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
    deltaClass = isGood ? "text-success" : "text-error";
    deltaLabel = `${delta > 0 ? "up" : "down"} ${abs}% vs prev`;
  }

  return (
    <div className="rounded-sm border border-fog bg-white p-4">
      <p className="text-xs font-medium text-stone">{label}</p>
      <p className={`price-mono mt-2 text-xl ${variant === "negative" ? "text-error" : "text-ink"}`}>
        {value}
      </p>
      {deltaLabel && (
        <p className={`mt-1 text-[11px] ${deltaClass}`}>
          {delta === 0 ? "" : delta! > 0 ? "\u2191 " : "\u2193 "}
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
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-sm border border-fog bg-white p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <p className="eyebrow">{title}</p>
        {hint && <p className="text-[11px] text-stone">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
