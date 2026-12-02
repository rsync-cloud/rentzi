import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { getDashboardStats } from "@/lib/admin/dashboard-stats";
import { RevenueSection } from "@/components/admin/revenue-section";
import { fmtNZ } from "@/lib/nz-time";
import { DashboardAutoRefresh } from "@/components/admin/dashboard-auto-refresh";
import { NzClock } from "@/components/admin/nz-clock";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const [stats, pendingRefundCandidates, pendingReviewCount, depositDueBookings, overdueReturnCount] = await Promise.all([
    getDashboardStats(),
    prisma.booking.findMany({
      where: {
        status: "Cancelled",
        paidAmount: { gt: 0 },
        cancelledAt: { gte: new Date(Date.now() - 90 * 86_400_000) },
      },
      select: {
        id: true,
        paidAmount: true,
        refunds: { select: { amount: true } },
      },
    }),
    prisma.review.count({ where: { status: "Pending" } }),
    prisma.booking.findMany({
      where: {
        status: "Confirmed",
        paymentStatus: "deposit_paid",
        pickupDate: { lte: new Date(Date.now() + 7 * 86_400_000) },
      },
      select: { id: true, pickupDate: true },
    }),
    prisma.booking.count({
      where: {
        status: { in: ["Hired", "Overdue"] },
        returnDate: { lt: new Date() },
      },
    }),
  ]);

  const now = new Date();
  const pendingRefundCount = pendingRefundCandidates.filter((b) => {
    const refunded = b.refunds.reduce((s, r) => s + r.amount, 0);
    return b.paidAmount - refunded > 0;
  }).length;
  const overdueDepositCount = depositDueBookings.filter((b) => b.pickupDate < now).length;
  const upcomingDepositCount = depositDueBookings.length - overdueDepositCount;
  const urgentCompliance = stats.complianceAlerts.filter((a) => a.severity === "urgent").length;

  const nzDateStr = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  type ActionItem = {
    label: string;
    hint: string;
    href: string;
    severity: "error" | "warning" | "info";
  };

  const actionItems: ActionItem[] = [];

  if (overdueReturnCount > 0) {
    actionItems.push({
      label: `${overdueReturnCount} overdue vehicle return${overdueReturnCount === 1 ? "" : "s"}`,
      hint: "Scheduled return time has passed. Follow up with driver or process vehicle check-in.",
      href: "/admin/pickups?tab=returns",
      severity: "error",
    });
  }

  if (pendingRefundCount > 0) {
    actionItems.push({
      label: `${pendingRefundCount} refund${pendingRefundCount === 1 ? "" : "s"} pending review`,
      hint: "Customer cancelled. Process via Stripe from the booking detail page.",
      href: "/admin/bookings?status=Cancelled",
      severity: "error",
    });
  }

  if (overdueDepositCount > 0) {
    actionItems.push({
      label: `${overdueDepositCount} deposit balance${overdueDepositCount === 1 ? "" : "s"} overdue`,
      hint: "Pickup date has passed without collecting balance. Contact the customer.",
      href: "/admin/bookings",
      severity: "error",
    });
  }

  if (urgentCompliance > 0) {
    actionItems.push({
      label: `${urgentCompliance} overdue compliance alert${urgentCompliance === 1 ? "" : "s"}`,
      hint: "WOF, rego, or service expired. Block the vehicle if not already blocked.",
      href: "/admin/maintenance",
      severity: "error",
    });
  }

  if (stats.counts.pendingInquiries > 0) {
    actionItems.push({
      label: `${stats.counts.pendingInquiries} new inquir${stats.counts.pendingInquiries === 1 ? "y" : "ies"} awaiting response`,
      hint: "Target: respond within 1 business hour.",
      href: "/admin/inquiries?status=New",
      severity: "warning",
    });
  }

  if (pendingReviewCount > 0) {
    actionItems.push({
      label: `${pendingReviewCount} review${pendingReviewCount === 1 ? "" : "s"} awaiting moderation`,
      hint: "Approve, reject, or respond from the reviews page.",
      href: "/admin/reviews",
      severity: "warning",
    });
  }

  if (upcomingDepositCount > 0) {
    actionItems.push({
      label: `${upcomingDepositCount} deposit balance${upcomingDepositCount === 1 ? "" : "s"} to collect (upcoming pickups)`,
      hint: "Collect at pickup via the booking detail page.",
      href: "/admin/bookings",
      severity: "info",
    });
  }

  if (stats.counts.vehiclesInMaintenance > 0) {
    actionItems.push({
      label: `${stats.counts.vehiclesInMaintenance} vehicle${stats.counts.vehiclesInMaintenance === 1 ? "" : "s"} in maintenance`,
      hint: "Confirm expected return date. Update status when back on the road.",
      href: "/admin/vehicles?status=Maintenance",
      severity: "info",
    });
  }

  const totalActiveFleet = stats.counts.vehiclesAvailable + stats.counts.vehiclesOnHire;

  return (
    <div className="space-y-6">
      <DashboardAutoRefresh />

      <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-fog bg-white p-5 shadow-2xs">
        <div>
          <p className="eyebrow flex flex-wrap items-center gap-2">
            <span>COMMAND CENTRE - {nzDateStr.toUpperCase()}</span>
            <span className="rounded-full border border-fog bg-bone px-2.5 py-0.5 text-[10px] font-semibold text-ink">
              <NzClock />
            </span>
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
            Good {now.getHours() < 12 ? "morning" : now.getHours() < 18 ? "afternoon" : "evening"}.
          </h1>
          <p className="mt-1 text-xs text-stone">
            Auto-refreshes every 60 seconds - {totalActiveFleet} active fleet vehicles ({stats.counts.vehiclesAvailable} available, {stats.counts.vehiclesOnHire} on hire)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {auth.role !== "read_only" && (
            <>
              <Link
                href="/admin/bookings/new"
                className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rust-dark"
              >
                + New booking
              </Link>
              <Link
                href="/admin/vehicles/new"
                className="rounded-xl border border-ink px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
              >
                + New vehicle
              </Link>
            </>
          )}
          <Link
            href="/admin/reservations"
            className="rounded-xl border border-fog bg-bone px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white"
          >
            Reservations
          </Link>
        </div>
      </header>

      {actionItems.length > 0 ? (
        <section className="overflow-hidden rounded-2xl border border-rose-300 bg-rose-50/70 shadow-2xs">
          <div className="flex items-center justify-between border-b border-rose-200 bg-rose-100/70 px-4 py-2.5">
            <p className="eyebrow text-rose-950">REQUIRES ACTION</p>
            <span className="rounded-full border border-rose-400 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-rose-950">
              {actionItems.length} item{actionItems.length === 1 ? "" : "s"}
            </span>
          </div>
          <ul className="divide-y divide-rose-200/80 bg-white/80">
            {actionItems.map((item, i) => (
              <li key={i}>
                <Link
                  href={item.href}
                  className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-rose-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{item.label}</p>
                    <p className="mt-0.5 text-xs text-stone">{item.hint}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-900">
                    View &rarr;
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="rounded-2xl border border-emerald-400 bg-emerald-50 px-4 py-3.5 shadow-2xs">
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-950">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-xs text-white" aria-hidden="true">
              &#10003;
            </span>
            Nothing needs your attention right now.
          </p>
        </section>
      )}

      <section>
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone">
          OPERATIONS
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            label="Active bookings"
            value={String(stats.counts.activeBookings)}
            href="/admin/bookings?status=Confirmed"
          />
          <Kpi
            label="Today's pickups"
            value={String(stats.counts.todaysPickups)}
            href="/admin/pickups"
          />
          <Kpi
            label="Today's returns"
            value={String(stats.counts.todaysReturns)}
            href="/admin/pickups?tab=returns"
          />
          <Kpi
            label="Fleet utilisation"
            value={`${stats.utilisationPct}%`}
            hint={`${stats.counts.vehiclesOnHire} on hire / ${totalActiveFleet} active`}
          />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-fog bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">TODAY'S PICKUPS</p>
            <Link href="/admin/pickups" className="text-xs font-semibold text-rust hover:underline">
              See all &rarr;
            </Link>
          </div>
          {stats.todayPickups.length === 0 ? (
            <p className="p-5 text-sm text-stone">Nothing scheduled.</p>
          ) : (
            <ul className="divide-y divide-fog/70">
              {stats.todayPickups.slice(0, 4).map((b) => (
                <li key={b.id} className="group relative px-4 py-3 transition-colors hover:bg-bone/60">
                  <Link href={`/admin/bookings/${b.id}`} className="flex items-start justify-between gap-3 text-sm hover:text-rust">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">
                        {b.customerName} <span className="price-mono text-xs text-stone">- {b.reference}</span>
                      </p>
                      <p className="text-xs text-stone">
                        {b.vehicleName} - {b.location} - {b.pickupTime}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-rust">View</span>
                  </Link>
                  <div className="pointer-events-none invisible absolute right-4 top-full z-30 mt-1 w-64 rounded-xl border border-fog bg-white p-3 text-xs text-ink opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100">
                    <p className="font-semibold text-rust">{b.reference}</p>
                    <p className="mt-1 text-stone">Rego: <span className="price-mono font-medium text-ink">{b.vehicleRego ?? "Unallocated"}</span></p>
                    <p className="text-stone">Pickup: <span className="font-medium text-ink">{b.pickupDateLabel} ({b.pickupTime})</span></p>
                    <p className="text-stone">Return: <span className="font-medium text-ink">{b.returnDateLabel} ({b.returnTime})</span></p>
                    <p className="text-stone">Duration: <span className="font-medium text-ink">{b.days} day{b.days === 1 ? "" : "s"}</span></p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-fog bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">TODAY'S RETURNS</p>
            <Link href="/admin/pickups?tab=returns" className="text-xs font-semibold text-rust hover:underline">
              See all &rarr;
            </Link>
          </div>
          {stats.todayReturns.length === 0 ? (
            <p className="p-5 text-sm text-stone">Nothing scheduled.</p>
          ) : (
            <ul className="divide-y divide-fog/70">
              {stats.todayReturns.slice(0, 4).map((b) => (
                <li key={b.id} className="group relative px-4 py-3 transition-colors hover:bg-bone/60">
                  <Link href={`/admin/bookings/${b.id}`} className={`flex items-start justify-between gap-3 text-sm hover:text-rust ${b.isLate ? "text-rose-900" : ""}`}>
                    <div className="min-w-0">
                      <p className={b.isLate ? "font-medium text-rose-900" : "font-medium text-ink"}>
                        {b.customerName} <span className="price-mono text-xs text-stone">- {b.reference}</span>
                        {b.isLate && (
                          <span className="ml-2 rounded-full border border-rose-500 bg-rose-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-950">
                            Late
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-stone">{b.vehicleName} - {b.location} - {b.returnTime}</p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-rust">View</span>
                  </Link>
                  <div className="pointer-events-none invisible absolute right-4 top-full z-30 mt-1 w-64 rounded-xl border border-fog bg-white p-3 text-xs text-ink opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100">
                    <p className="font-semibold text-rust">{b.reference}</p>
                    <p className="mt-1 text-stone">Rego: <span className="price-mono font-medium text-ink">{b.vehicleRego ?? "Unallocated"}</span></p>
                    <p className="text-stone">Pickup: <span className="font-medium text-ink">{b.pickupDateLabel} ({b.pickupTime})</span></p>
                    <p className="text-stone">Return: <span className="font-medium text-ink">{b.returnDateLabel} ({b.returnTime})</span></p>
                    <p className="text-stone">Duration: <span className="font-medium text-ink">{b.days} day{b.days === 1 ? "" : "s"}</span></p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {stats.complianceAlerts.length > 0 && (
        <section className="rounded-2xl border border-fog bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">COMPLIANCE ALERTS</p>
            <Link href="/admin/maintenance" className="text-xs font-semibold text-rust hover:underline">
              See all &rarr;
            </Link>
          </div>
          <ul className="divide-y divide-fog/70">
            {stats.complianceAlerts.slice(0, 5).map((a, i) => (
              <li key={`${a.vehicleId}-${a.alertType}-${i}`} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-ink">
                    <span className="price-mono">{a.rego}</span> {a.make} {a.model}
                  </p>
                  <p className="text-xs text-stone">
                    {a.alertType} expires {fmtNZ(a.expiryDate)}
                    {a.daysUntil >= 0 ? ` (${a.daysUntil} day${a.daysUntil === 1 ? "" : "s"})` : " (overdue)"}
                  </p>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  a.severity === "urgent" ? "border-rose-500 bg-rose-100 text-rose-950"
                  : a.severity === "warning" ? "border-amber-500 bg-amber-100 text-amber-950"
                  : "border-sky-500 bg-sky-100 text-sky-950"
                }`}>
                  {a.severity}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <RevenueSection revenue={stats.revenue} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-fog bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">LATEST REVIEWS</p>
            <Link href="/admin/reviews" className="text-xs font-semibold text-rust hover:underline">
              Moderate
            </Link>
          </div>
          {stats.latestReviews.length === 0 ? (
            <p className="p-5 text-sm text-stone">No reviews yet.</p>
          ) : (
            <ul className="divide-y divide-fog/70">
              {stats.latestReviews.map((r) => (
                <li key={r.id} className="px-4 py-3 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-medium text-ink">
                      <span className="text-xs text-stone">{"*".repeat(r.rating)}{"-".repeat(5 - r.rating)}</span>
                      {" "}{r.title ?? "(no title)"}
                    </p>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      r.status === "Approved" ? "border-emerald-500 bg-emerald-100 text-emerald-950"
                      : r.status === "Rejected" ? "border-rose-500 bg-rose-100 text-rose-950"
                      : "border-amber-500 bg-amber-100 text-amber-950"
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

        <section className="rounded-2xl border border-fog bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-fog px-4 py-3">
            <p className="eyebrow">LIVE ACTIVITY</p>
            <Link href="/admin/audit-log" className="text-xs font-semibold text-rust hover:underline">
              Full log
            </Link>
          </div>
          {stats.recentActivity.length === 0 ? (
            <p className="p-5 text-sm text-stone">No activity yet.</p>
          ) : (
            <ul className="divide-y divide-fog/70">
              {stats.recentActivity.slice(0, 8).map((a) => (
                <li key={a.id} className="px-4 py-2.5 text-xs">
                  <p className="font-medium text-ink">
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

function Kpi({ label, value, hint, href }: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
}) {
  const inner = (
    <>
      <p className="text-xs font-medium text-stone">{label}</p>
      <p className="price-mono mt-2 text-2xl font-semibold text-ink">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-stone">{hint}</p>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-2xl border border-fog bg-white p-4 shadow-2xs transition-colors hover:border-stone"
      >
        {inner}
      </Link>
    );
  }

  return (
    <div className="rounded-2xl border border-fog bg-white p-4 shadow-2xs">
      {inner}
    </div>
  );
}
