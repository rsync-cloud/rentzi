import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guard";
import { getReportsData, type ReportGroupBy } from "@/lib/admin/reports-data";
import { formatNZD } from "@/lib/format";
import { ReportsFilters } from "@/components/admin/reports-filters";
import { ReportsExportButton } from "@/components/admin/reports-export-button";

export const metadata = { title: "Reports" };

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; groupBy?: string }>;
}) {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : auth.reason === "mfa_required" ? "/admin/mfa" : "/admin");

  const sp = await searchParams;
  const today = new Date();
  const defaultTo = today.toISOString().slice(0, 10);
  const defaultFrom = new Date(today.getTime() - 29 * 86_400_000).toISOString().slice(0, 10);

  const fromIso = sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) ? sp.from : defaultFrom;
  const toIso = sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to) ? sp.to : defaultTo;
  const groupBy: ReportGroupBy = (["day", "week", "month"].includes(sp.groupBy ?? "")
    ? sp.groupBy
    : "day") as ReportGroupBy;

  const data = await getReportsData({ fromIso, toIso, groupBy });

  const maxRevenueOverTime = Math.max(1, ...data.revenueOverTime.map((r) => r.revenue));
  const maxVehicleRevenue = Math.max(1, ...data.topVehicles.map((v) => v.revenue));
  const maxCategoryRevenue = Math.max(1, ...data.byCategory.map((c) => c.revenue));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">FINANCE</p>
          <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Reports</h1>
          <p className="mt-1 text-sm text-stone">
            {fromIso} to {toIso} ({data.range.periodDays} days)
          </p>
        </div>
        <ReportsExportButton fromIso={fromIso} toIso={toIso} groupBy={groupBy} />
      </header>

      <ReportsFilters fromIso={fromIso} toIso={toIso} />

      {/* Metrics grid */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Total revenue" value={formatNZD(data.metrics.totalRevenue)} />
        <Metric label="Refunds issued" value={formatNZD(data.metrics.totalRefunds)} variant="negative" />
        <Metric label="Net revenue" value={formatNZD(data.metrics.netRevenue)} />
        <Metric label="Bookings" value={String(data.metrics.bookingCount)} />
        <Metric label="Rental days" value={String(data.metrics.rentalDays)} />
        <Metric label="ADR" value={formatNZD(data.metrics.adr)} hint="Average daily rate" />
        <Metric label="Avg booking value" value={formatNZD(data.metrics.avgBookingValue)} />
        <Metric label="RevPAV" value={formatNZD(data.metrics.revPav)} hint={`Rev / ${data.metrics.activeVehicleCount} active vehicles x ${data.range.periodDays} days`} />
        <Metric label="Utilisation" value={`${data.metrics.utilisationPct}%`} />
        <Metric label="Cancellations" value={String(data.metrics.cancelledCount)} hint={`Value ${formatNZD(data.metrics.cancelledValue)}`} />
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
                  <div className="h-5 rounded-sm bg-rust/80" style={{ width: `${(r.revenue / maxRevenueOverTime) * 100}%`, minWidth: r.revenue > 0 ? "4px" : "0" }} />
                </div>
                <span className="price-mono w-28 shrink-0 text-right text-xs text-ink">{formatNZD(r.revenue)}</span>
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
                  <td className="py-1.5 text-ink">{v.make} {v.model}</td>
                  <td className="py-1.5 text-right text-stone">{v.bookings}</td>
                  <td className="py-1.5 text-right price-mono text-xs">{formatNZD(v.revenue)}</td>
                  <td className="py-1.5 pl-3">
                    <div className="h-3 rounded-sm bg-success/60" style={{ width: `${(v.revenue / maxVehicleRevenue) * 100}%` }} />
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
                    <div className="h-3 rounded-sm bg-bush/60" style={{ width: `${(c.revenue / maxCategoryRevenue) * 100}%` }} />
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
        Insurance tier, extras, and discount breakdowns are Phase 8.5 additions.
        Stripe reconciliation view is Phase 8.5.
      </p>
    </div>
  );
}

function Metric({ label, value, hint, variant }: { label: string; value: string; hint?: string; variant?: "negative" }) {
  return (
    <div className="rounded-sm border border-fog bg-white p-4">
      <p className="text-xs font-medium text-stone">{label}</p>
      <p className={`price-mono mt-2 text-xl ${variant === "negative" ? "text-error" : "text-ink"}`}>{value}</p>
      {hint && <p className="mt-1 text-[11px] text-stone">{hint}</p>}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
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
