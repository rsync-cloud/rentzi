import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getDashboardStats } from "@/lib/admin/dashboard-stats";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";
import { DashboardAutoRefresh } from "@/components/admin/dashboard-auto-refresh";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const stats = await getDashboardStats();

  return (
    <div className="space-y-8">
      <DashboardAutoRefresh />

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">DASHBOARD</p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
            Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}.
          </h1>
          <p className="mt-1 text-sm text-stone">Updated every 60 seconds.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {auth.role !== "read_only" && (
            <>
              <Link href="/admin/bookings/new" className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark">
                + New booking
              </Link>
              <Link href="/admin/vehicles/new" className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
                + New vehicle
              </Link>
            </>
          )}
          <Link href="/admin/calendar" className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
            View calendar
          </Link>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Today" value={formatNZD(stats.revenue.today)} />
        <Kpi label="Week to date" value={formatNZD(stats.revenue.wtd)} />
        <Kpi label="Month to date" value={formatNZD(stats.revenue.mtd)} />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Active bookings" value={String(stats.counts.activeBookings)} href="/admin/bookings?status=Confirmed" />
        <Kpi label="Today's pickups" value={String(stats.counts.todaysPickups)} href="/admin/pickups" />
        <Kpi label="Today's returns" value={String(stats.counts.todaysReturns)} href="/admin/pickups?tab=returns" />
        <Kpi label="Fleet utilisation" value={`${stats.utilisationPct}%`} hint={`${stats.counts.vehiclesOnHire} on hire / ${stats.counts.vehiclesAvailable + stats.counts.vehiclesOnHire} active`} />
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Pending inquiries" value={String(stats.counts.pendingInquiries)} href="/admin/inquiries?status=New" variant={stats.counts.pendingInquiries > 0 ? "warning" : "default"} />
        <Kpi label="Vehicles in maintenance" value={String(stats.counts.vehiclesInMaintenance)} href="/admin/vehicles?status=Maintenance" />
        <Kpi label="Compliance alerts" value={String(stats.complianceAlerts.length)} href="/admin/maintenance" variant={stats.complianceAlerts.some((a) => a.severity === "urgent") ? "error" : stats.complianceAlerts.length > 0 ? "warning" : "default"} />
      </section>

      {stats.complianceAlerts.length > 0 && (
        <section className="rounded-sm border border-fog bg-white">
          <div className="flex items-baseline justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">COMPLIANCE ALERTS</p>
            <Link href="/admin/maintenance" className="text-xs text-rust hover:underline">See all</Link>
          </div>
          <ul className="divide-y divide-fog/60">
            {stats.complianceAlerts.slice(0, 5).map((a, i) => (
              <li key={`${a.vehicleId}-${a.alertType}-${i}`} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="text-ink">
                    <span className="price-mono">{a.rego}</span> {a.make} {a.model}
                  </p>
                  <p className="text-xs text-stone">
                    {a.alertType} expires {fmtNZ(a.expiryDate)}
                    {a.daysUntil >= 0 ? ` (${a.daysUntil} day${a.daysUntil === 1 ? "" : "s"})` : " (overdue)"}
                  </p>
                </div>
                <span className={`rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                  a.severity === "urgent" ? "bg-error/10 text-error"
                  : a.severity === "warning" ? "bg-warning/10 text-warning"
                  : "bg-info/10 text-info"
                }`}>
                  {a.severity}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-sm border border-fog bg-white">
          <div className="flex items-baseline justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">TODAY'S PICKUPS</p>
            <Link href="/admin/pickups" className="text-xs text-rust hover:underline">See all</Link>
          </div>
          {stats.todayPickups.length === 0 ? (
            <p className="p-4 text-sm text-stone">Nothing scheduled.</p>
          ) : (
            <ul className="divide-y divide-fog/60">
              {stats.todayPickups.slice(0, 4).map((b) => (
                <li key={b.id} className="px-4 py-3">
                  <Link href={`/admin/bookings/${b.id}`} className="flex items-start justify-between gap-3 text-sm hover:text-rust">
                    <div className="min-w-0">
                      <p className="text-ink">{b.customerName} <span className="text-xs text-stone">- {b.reference}</span></p>
                      <p className="text-xs text-stone">{b.vehicleName} - {b.location} - {b.pickupTime}</p>
                    </div>
                    <span className="shrink-0 text-xs text-rust">View</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-sm border border-fog bg-white">
          <div className="flex items-baseline justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">TODAY'S RETURNS</p>
            <Link href="/admin/pickups?tab=returns" className="text-xs text-rust hover:underline">See all</Link>
          </div>
          {stats.todayReturns.length === 0 ? (
            <p className="p-4 text-sm text-stone">Nothing scheduled.</p>
          ) : (
            <ul className="divide-y divide-fog/60">
              {stats.todayReturns.slice(0, 4).map((b) => (
                <li key={b.id} className="px-4 py-3">
                  <Link href={`/admin/bookings/${b.id}`} className={`flex items-start justify-between gap-3 text-sm hover:text-rust ${b.isLate ? "text-error" : ""}`}>
                    <div className="min-w-0">
                      <p className={b.isLate ? "text-error" : "text-ink"}>
                        {b.customerName} <span className="text-xs text-stone">- {b.reference}</span>
                        {b.isLate && <span className="ml-2 rounded-sm bg-error/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-error">Late</span>}
                      </p>
                      <p className="text-xs text-stone">{b.vehicleName} - {b.location} - {b.returnTime}</p>
                    </div>
                    <span className="shrink-0 text-xs text-rust">View</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-sm border border-fog bg-white">
          <div className="flex items-baseline justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">LATEST REVIEWS</p>
            <Link href="/admin/reviews" className="text-xs text-rust hover:underline">Moderate</Link>
          </div>
          {stats.latestReviews.length === 0 ? (
            <p className="p-4 text-sm text-stone">No reviews yet.</p>
          ) : (
            <ul className="divide-y divide-fog/60">
              {stats.latestReviews.map((r) => (
                <li key={r.id} className="px-4 py-3 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-ink">
                      <span className="text-xs text-stone">{"*".repeat(r.rating)}{"-".repeat(5 - r.rating)}</span>
                      {" "}{r.title ?? "(no title)"}
                    </p>
                    <span className={`rounded-sm px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${
                      r.status === "Approved" ? "bg-success/10 text-success"
                      : r.status === "Rejected" ? "bg-error/10 text-error"
                      : "bg-warning/10 text-warning"
                    }`}>{r.status}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-stone">
                    {r.customerName}{r.vehicleName ? ` - ${r.vehicleName}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-sm border border-fog bg-white">
          <div className="flex items-baseline justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">LIVE ACTIVITY</p>
            <Link href="/admin/audit-log" className="text-xs text-rust hover:underline">Full log</Link>
          </div>
          {stats.recentActivity.length === 0 ? (
            <p className="p-4 text-sm text-stone">No activity yet.</p>
          ) : (
            <ul className="divide-y divide-fog/60">
              {stats.recentActivity.slice(0, 8).map((a) => (
                <li key={a.id} className="px-4 py-2 text-xs">
                  <p className="text-ink">
                    <span className="price-mono">{a.action}</span>
                    {" - "}
                    <span className="text-stone">{a.entity}</span>
                  </p>
                  <p className="mt-0.5 text-stone">
                    {a.userEmail ?? "system"} - {new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", timeStyle: "short", dateStyle: "short" }).format(a.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Kpi({
  label, value, hint, href, variant = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  variant?: "default" | "warning" | "error";
}) {
  const borderClass =
    variant === "error" ? "border-error/40"
    : variant === "warning" ? "border-warning/40"
    : "border-fog";

  const inner = (
    <>
      <p className="text-xs font-medium text-stone">{label}</p>
      <p className="price-mono mt-2 text-2xl text-ink">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-stone">{hint}</p>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={`block rounded-sm border bg-white p-4 transition-colors hover:border-stone ${borderClass}`}
      >
        {inner}
      </Link>
    );
  }

  return (
    <div className={`rounded-sm border bg-white p-4 ${borderClass}`}>
      {inner}
    </div>
  );
}
