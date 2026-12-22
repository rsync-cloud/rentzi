export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { BookingsFilters } from "@/components/admin/bookings-filters";
import { Pagination } from "@/components/ui/pagination";
import { SortableTh } from "@/components/admin/sortable-th";

export const metadata = { title: "Bookings" };

const PAGE_SIZE = 30;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const STATUS_STYLES: Record<string, string> = {
  Reserved: "bg-amber-100 text-amber-950 border border-amber-300",
  Confirmed: "bg-sky-100 text-sky-950 border border-sky-300",
  Hired: "bg-emerald-100 text-emerald-950 border border-emerald-300",
  Overdue: "bg-rose-100 text-rose-950 border border-rose-300",
  Returned: "bg-stone-100 text-stone-800 border border-stone-300",
  Closed: "bg-stone-100 text-stone-800 border border-stone-300",
  Cancelled: "bg-rose-100 text-rose-950 border border-rose-300",
  refund_pending: "bg-emerald-100 text-emerald-950 border border-emerald-300",
};

function nzDateStartUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00+13:00`);
}

function nzDateEndUtc(iso: string): Date {
  return new Date(`${iso}T23:59:59.999+13:00`);
}

export default async function BookingsListPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    location?: string;
    from?: string;
    to?: string;
    page?: string;
    sort?: string;
    dir?: string;
  }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const sort = sp.sort ?? "createdAt";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams = {
    q: sp.q,
    status: sp.status,
    location: sp.location,
    from: sp.from,
    to: sp.to,
  };

  const fromIso = sp.from && DATE_RE.test(sp.from) ? sp.from : undefined;
  const toIso = sp.to && DATE_RE.test(sp.to) ? sp.to : undefined;
  const fromDate = fromIso ? nzDateStartUtc(fromIso) : undefined;
  const toDate = toIso ? nzDateEndUtc(toIso) : undefined;

  const locations = await prisma.location.findMany({ orderBy: { name: "asc" } });

  const where = {
    ...(sp.status
      ? sp.status === "Overdue"
        ? { status: "Hired", returnDate: { lt: new Date() } }
        : sp.status === "refund_pending"
          ? { status: "Cancelled", paidAmount: { gt: 0 } }
          : { status: sp.status }
      : {
          OR: [
            { status: { not: "Draft" } },
            { status: "Draft", customerId: { not: null } },
          ],
        }),
    ...(sp.location ? { pickupLocation: { name: sp.location } } : {}),
    ...(fromDate || toDate
      ? {
          pickupDate: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
    ...(sp.q
      ? {
          OR: [
            { reference: { contains: sp.q } },
            { guestName: { contains: sp.q } },
            { guestEmail: { contains: sp.q } },
            { guestPhone: { contains: sp.q } },
            { vehicle: { rego: { contains: sp.q } } },
          ],
        }
      : {}),
  };

  const bookingInclude = {
    vehicle: true,
    pickupLocation: true,
    customer: { select: { firstName: true, lastName: true } },
    refunds: { select: { amount: true } },
  } as const;

  const computeSortBalance = (b: {
    status: string;
    totalAmount: number;
    paidAmount: number;
    refunds: { amount: number }[];
  }) => {
    const refundedTotal = b.refunds.reduce((s, r) => s + r.amount, 0);
    const refundable = b.paidAmount - refundedTotal;
    if (b.status === "Cancelled" && refundable > 0) {
      // Refunds are displayed as +$X.XX (credit owed back); sort negative vs due or by signed amount
      return -refundable;
    }
    if (b.status !== "Cancelled" && b.status !== "Closed" && b.totalAmount > b.paidAmount) {
      return b.totalAmount - b.paidAmount;
    }
    return 0;
  };

  let bookings;
  let total;
  let unallocatedCount;

  if (sort === "balance") {
    const [allMatching, unalloc] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy: { createdAt: "desc" },
      }),
      prisma.booking.count({
        where: {
          vehicleId: null,
          status: { in: ["Reserved", "Confirmed"] },
        },
      }),
    ]);
    allMatching.sort((a, b) => {
      const diff = computeSortBalance(a) - computeSortBalance(b);
      if (diff !== 0) return dir === "asc" ? diff : -diff;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });
    total = allMatching.length;
    unallocatedCount = unalloc;
    bookings = allMatching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  } else {
    [bookings, total, unallocatedCount] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy:
          sort === "reference"
            ? { reference: dir }
            : sort === "customer"
              ? { guestName: dir }
              : sort === "vehicle"
                ? { vehicle: { rego: dir } }
                : sort === "pickup"
                  ? { pickupDate: dir }
                  : sort === "return"
                    ? { returnDate: dir }
                    : sort === "status"
                      ? { status: dir }
                      : sort === "total"
                        ? { totalAmount: dir }
                        : { createdAt: dir },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.booking.count({ where }),
      prisma.booking.count({
        where: {
          vehicleId: null,
          status: { in: ["Reserved", "Confirmed"] },
        },
      }),
    ]);
  }

  if (sp.status === "refund_pending") {
    const allCancelledWithPaid = await prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: { createdAt: "desc" },
    });
    const pendingRefundRows = allCancelledWithPaid.filter((b) => {
      const refundedTotal = b.refunds.reduce((s, r) => s + r.amount, 0);
      return b.paidAmount - refundedTotal > 0;
    });
    total = pendingRefundRows.length;
    if (sort === "balance") {
      pendingRefundRows.sort((a, b) => {
        const diff = computeSortBalance(a) - computeSortBalance(b);
        if (diff !== 0) return dir === "asc" ? diff : -diff;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });
    }
    bookings = pendingRefundRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  }

  const now = new Date();
  const pageOverdueCount = bookings.filter(
    (b) => b.status === "Hired" && b.returnDate < now,
  ).length;
  const pagePendingPayCount = bookings.filter(
    (b) => b.status === "Reserved" && b.paymentStatus === "unpaid",
  ).length;
  const pageRefundPendingCount = bookings.filter((b) => {
    const refunded = b.refunds.reduce((acc, r) => acc + r.amount, 0);
    return b.status === "Cancelled" && b.paidAmount - refunded > 0;
  }).length;
  const isUnfiltered = !sp.q && !sp.status && !sp.location && !fromIso && !toIso;

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-white/10 bg-gradient-to-r from-[#0B3048] via-[#0C3C57] to-[#0E5468] p-6 text-white shadow-[0_14px_34px_-16px_rgba(11,48,72,0.5)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
              Operations
            </p>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white md:text-3xl">
              Bookings
            </h1>
            <p className="mt-1.5 text-sm text-white/75">
              Manage reservations, vehicle allocations, payment balances, and pickup schedules.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {auth.role !== "read_only" && (
              <Link
                href="/admin/bookings/new"
                className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-[#B9F12F] px-5 text-sm font-bold text-[#0B3048] shadow-xs transition-colors hover:bg-[#a9df24]"
              >
                + New booking
              </Link>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-semibold text-white tabular-nums">
            {total.toLocaleString()} matching booking{total === 1 ? "" : "s"}
          </span>
          <Link
            href="/admin/bookings/unallocated"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-1 font-semibold text-amber-100 tabular-nums transition-colors hover:bg-amber-400/30"
          >
            {unallocatedCount} unallocated
          </Link>
          {pagePendingPayCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/60 bg-sky-400/20 px-3 py-1 font-semibold text-sky-100 tabular-nums">
              {pagePendingPayCount} awaiting payment on page
            </span>
          )}
          {pageOverdueCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/60 bg-rose-400/20 px-3 py-1 font-semibold text-rose-100 tabular-nums">
              {pageOverdueCount} overdue on page
            </span>
          )}
          {pageRefundPendingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-400/20 px-3 py-1 font-semibold text-emerald-100 tabular-nums">
              {pageRefundPendingCount} refund pending on page
            </span>
          )}
          {!isUnfiltered && (
            <Link
              href="/admin/bookings"
              className="ml-auto font-semibold text-[#B9F12F] hover:underline"
            >
              Clear filters
            </Link>
          )}
        </div>
      </header>

      <details className="rounded-2xl border border-fog bg-white p-4 text-xs shadow-xs">
        <summary className="cursor-pointer font-semibold text-ink">
          Booking &amp; queue status guide (Draft, Unallocated, Reserved, Confirmed, Hired, Returned, Closed, Cancelled)
        </summary>
        <div className="mt-3 grid gap-2 text-stone sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <strong className="text-ink">Draft:</strong> Incomplete customer checkout session. No confirmed hold or payment lock yet.
          </div>
          <div>
            <strong className="text-ink">Unallocated:</strong> A booking or hold without a specific fleet vehicle assigned yet.
          </div>
          <div>
            <strong className="text-ink">Reserved:</strong> Pay-later reservation hold awaiting payment before its expiry time.
          </div>
          <div>
            <strong className="text-ink">Confirmed:</strong> Payment/booking confirmed and scheduled for customer pickup.
          </div>
          <div>
            <strong className="text-ink">Hired / Overdue:</strong> Vehicle checked out to customer (<em>Overdue</em> if past scheduled return time).
          </div>
          <div>
            <strong className="text-ink">Returned:</strong> Vehicle checked back in and inspected, awaiting final financial/admin settlement.
          </div>
          <div>
            <strong className="text-ink">Closed:</strong> Completed lifecycle—charges, refunds, and bond settled.
          </div>
          <div>
            <strong className="text-ink">Cancelled:</strong> Booking or hold cancelled (may still have a refundable balance).
          </div>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/admin/bookings"
          className="rounded-full bg-bush px-4 py-1.5 text-xs font-semibold text-bone"
        >
          All bookings
        </Link>
        <Link
            href="/admin/bookings/unallocated"
            className="rounded-full border border-fog bg-white px-4 py-1.5 text-xs font-semibold text-stone transition-colors hover:border-stone hover:text-ink"
          >
            Unallocated ({unallocatedCount})
          </Link>
      </div>

      <BookingsFilters locations={locations.map((l) => ({ id: l.id, name: l.name }))} />

      <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
            <tr>
              <SortableTh
                label="Reference"
                column="reference"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/bookings"
              />
              <SortableTh
                label="Customer"
                column="customer"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/bookings"
              />
              <SortableTh
                label="Vehicle"
                column="vehicle"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/bookings"
              />
              <SortableTh
                label="Pickup"
                column="pickup"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/bookings"
              />
              <SortableTh
                label="Return"
                column="return"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/bookings"
              />
              <SortableTh
                label="Status"
                column="status"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/bookings"
              />
              <SortableTh
                label="Total"
                column="total"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/bookings"
                align="right"
              />
              <SortableTh
                label="Balance"
                column="balance"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/bookings"
                align="right"
              />
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-fog/70">
            {bookings.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-6 py-14 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-fog bg-bone text-stone">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        className="h-6 w-6"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
                        />
                      </svg>
                    </div>
                    <h3 className="mt-3.5 font-display text-lg font-semibold text-ink">
                      No matching bookings found
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone">
                      We couldn&apos;t find any reservations matching your current search, status, location, or pickup date filters.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <Link
                        href="/admin/bookings"
                        className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                      >
                        Clear all filters
                      </Link>
                      {auth.role !== "read_only" && (
                        <Link
                          href="/admin/bookings/new"
                          className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rust-dark"
                        >
                          + Create new booking
                        </Link>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              bookings.map((b) => {
                const customerName = b.guestName
                  ? b.guestName
                  : `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""}`.trim() ||
                    "Guest";

                const refundedTotal = b.refunds.reduce((s, r) => s + r.amount, 0);
                const refundable = b.paidAmount - refundedTotal;

                let balanceAmount = 0;
                let balanceKind: "due" | "refund" | "none" = "none";
                if (b.status === "Cancelled" && refundable > 0) {
                  balanceAmount = refundable;
                  balanceKind = "refund";
                } else if (
                  b.status !== "Cancelled" &&
                  b.status !== "Closed" &&
                  b.totalAmount > b.paidAmount
                ) {
                  balanceAmount = b.totalAmount - b.paidAmount;
                  balanceKind = "due";
                }

                const isOverdue = b.status === "Hired" && b.returnDate < now;

                return (
                  <tr key={b.id} className="transition-colors hover:bg-bone/40">
                    <td className="p-3">
                      <Link
                        href={`/admin/bookings/${b.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="price-mono text-xs font-semibold text-rust hover:underline"
                      >
                        {b.reference}
                      </Link>
                    </td>
                    <td className="p-3">
                      <p className="font-medium text-ink">{customerName}</p>
                      {b.guestPhone && (
                        <p className="text-xs text-stone">{b.guestPhone}</p>
                      )}
                    </td>
                    <td className="p-3">
                      {b.vehicle ? (
                        <>
                          <p className="text-ink">
                            {b.vehicle.make} {b.vehicle.model}
                          </p>
                          <p className="price-mono text-xs text-stone">{b.vehicle.rego}</p>
                        </>
                      ) : (
                        <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                          Unallocated
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-xs text-stone">
                      <span className="font-medium text-ink">{fmtNZ(b.pickupDate)}</span>
                      <br />
                      {fmtNZTime(b.pickupDate)} &middot; {b.pickupLocation.name}
                    </td>
                    <td className="p-3 text-xs text-stone">
                      <span className="font-medium text-ink">{fmtNZ(b.returnDate)}</span>
                      <br />
                      {fmtNZTime(b.returnDate)}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            STATUS_STYLES[b.status] ?? "bg-bone text-ink border border-fog"
                          }`}
                        >
                          {b.status}
                        </span>
                        {isOverdue && (
                          <span className="rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-950">
                            Overdue
                          </span>
                        )}
                        {b.status === "Reserved" && b.paymentStatus === "unpaid" && (
                          <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-950">
                            Pending payment
                          </span>
                        )}
                        {b.status === "Cancelled" && refundable > 0 && (
                          <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-950">
                            Refund pending
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-right price-mono text-xs font-medium text-ink">
                      {formatNZD(b.totalAmount)}
                    </td>
                    <td className="p-3 text-right price-mono text-xs">
                      {balanceKind === "due" && (
                        <span className="font-semibold text-rose-800">
                          {formatNZD(balanceAmount)}
                        </span>
                      )}
                      {balanceKind === "refund" && (
                        <span className="font-semibold text-emerald-800">
                          +{formatNZD(balanceAmount)}
                        </span>
                      )}
                      {balanceKind === "none" && <span className="font-medium text-ink">0</span>}
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/bookings/${b.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        basePath="/admin/bookings"
        baseQuery={sortParams}
      />
    </div>
  );
}
