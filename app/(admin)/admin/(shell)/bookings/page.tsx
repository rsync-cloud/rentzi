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

const STATUS_STYLES: Record<string, string> = {
  Reserved: "bg-warning/10 text-warning",
  Confirmed: "bg-info/10 text-info",
  Hired: "bg-success/10 text-success",
  Overdue: "bg-error/10 text-error",
  Returned: "bg-fog text-stone",
  Closed: "bg-fog text-stone",
  Cancelled: "bg-error/10 text-error",
};

export default async function BookingsListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; location?: string; page?: string; sort?: string; dir?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));
  const sort = sp.sort ?? "createdAt";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams = { q: sp.q, status: sp.status, location: sp.location };

  const locations = await prisma.location.findMany({ orderBy: { name: "asc" } });

  const where = {
    ...(sp.status
      ? sp.status === "Overdue"
        ? { status: "Hired", returnDate: { lt: new Date() } }
        : { status: sp.status }
      : {
          OR: [
            { status: { not: "Draft" } },
            { status: "Draft", customerId: { not: null } },
          ],
        }),
    ...(sp.location ? { pickupLocation: { name: sp.location } } : {}),
    ...(sp.q
      ? {
          OR: [
            { reference: { contains: sp.q, mode: "insensitive" as const } },
            { guestName: { contains: sp.q, mode: "insensitive" as const } },
            { guestEmail: { contains: sp.q, mode: "insensitive" as const } },
            { guestPhone: { contains: sp.q, mode: "insensitive" as const } },
            { vehicle: { rego: { contains: sp.q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: {
        vehicle: true,
        pickupLocation: true,
        customer: { select: { firstName: true, lastName: true } },
        refunds: { select: { amount: true } },
      },
      orderBy:
        sort === "reference" ? { reference: dir }
        : sort === "customer" ? { guestName: dir }
        : sort === "vehicle" ? { vehicle: { rego: dir } }
        : sort === "pickup" ? { pickupDate: dir }
        : sort === "return" ? { returnDate: dir }
        : sort === "status" ? { status: dir }
        : sort === "total" ? { totalAmount: dir }
        : sort === "balance" ? { totalAmount: dir }
        : { createdAt: dir },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.booking.count({ where }),
  ]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">OPERATIONS</p>
          <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Bookings</h1>
          <p className="mt-1 text-sm text-stone">{total} total</p>
        </div>
        {auth.role !== "read_only" && (
          <Link href="/admin/bookings/new" className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark">
            + New booking
          </Link>
        )}
      </header>

<details className="rounded-sm border border-fog bg-white p-4 text-xs">
        <summary className="cursor-pointer font-medium text-ink">
          Booking &amp; queue status guide (Draft, Unallocated, Reserved, Confirmed, Hired, Returned, Closed, Cancelled)
        </summary>
        <div className="mt-3 grid gap-2 text-stone sm:grid-cols-2 lg:grid-cols-3">
          <div><strong className="text-ink">Draft:</strong> Incomplete customer checkout session. No confirmed hold or payment lock yet; cleaned up automatically if abandoned.</div>
          <div><strong className="text-ink">Unallocated:</strong> A booking or hold without a specific fleet vehicle assigned yet (needs vehicle allocation before pickup).</div>
          <div><strong className="text-ink">Reserved:</strong> Pay-later reservation hold awaiting payment before its expiry time (<span className="font-mono">paymentDueAt</span>).</div>
          <div><strong className="text-ink">Confirmed:</strong> Payment/booking confirmed and scheduled for customer pickup.</div>
          <div><strong className="text-ink">Hired / Overdue:</strong> Vehicle checked out to customer (<em>Overdue</em> if past scheduled return time without return check-in).</div>
          <div><strong className="text-ink">Returned:</strong> Vehicle checked back in and inspected, but final financial/admin settlement is not yet finalized.</div>
          <div><strong className="text-ink">Closed:</strong> Fully completed lifecycle—vehicle returned, charges/refunds/bond settled, and record finalized.</div>
          <div><strong className="text-ink">Cancelled:</strong> Booking or hold cancelled (may still have a refundable balance if payment was taken).</div>
        </div>
      </details>


      <div className="flex flex-wrap gap-2 border-b border-fog pb-2">
        <Link href="/admin/bookings" className="rounded-sm bg-bone px-3 py-1.5 text-xs font-medium text-ink">
          All bookings
        </Link>
        <Link href="/admin/bookings/unallocated" className="rounded-sm border border-fog px-3 py-1.5 text-xs font-medium text-stone hover:border-stone hover:text-ink">
          Unallocated
        </Link>
      </div>

      <BookingsFilters locations={locations.map((l) => ({ id: l.id, name: l.name }))} />

      <div className="overflow-x-auto rounded-sm border border-fog bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
            <tr>
              <SortableTh label="Reference" column="reference" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/bookings" />
              <SortableTh label="Customer" column="customer" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/bookings" />
              <SortableTh label="Vehicle" column="vehicle" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/bookings" />
              <SortableTh label="Pickup" column="pickup" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/bookings" />
              <SortableTh label="Return" column="return" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/bookings" />
              <SortableTh label="Status" column="status" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/bookings" />
              <SortableTh label="Total" column="total" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/bookings" align="right" />
              <SortableTh label="Balance" column="balance" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/bookings" align="right" />
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {bookings.length === 0 ? (
              <tr><td colSpan={9} className="p-6 text-center text-stone">No bookings match those filters.</td></tr>
            ) : bookings.map((b) => {
              const customerName = b.guestName
                ? b.guestName
                : `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""}`.trim() || "Guest";

              const refundedTotal = b.refunds.reduce((s, r) => s + r.amount, 0);
              const refundable = b.paidAmount - refundedTotal;

              // Balance column: what the customer still owes OR what's owed back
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

              return (
                <tr key={b.id} className="border-t border-fog hover:bg-bone/40">
                  <td className="p-3">
                    <Link
                      href={`/admin/bookings/${b.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="price-mono text-xs text-rust hover:underline"
                    >
                      {b.reference}
                    </Link>
                  </td>
                  <td className="p-3">
                    <p className="text-ink">{customerName}</p>
                    {b.guestPhone && <p className="text-xs text-stone">{b.guestPhone}</p>}
                  </td>
                  <td className="p-3">
                    {b.vehicle ? (
                      <>
                        <p className="text-ink">{b.vehicle.make} {b.vehicle.model}</p>
                        <p className="price-mono text-xs text-stone">{b.vehicle.rego}</p>
                      </>
                    ) : (
                      <span className="text-xs text-warning">Unallocated</span>
                    )}
                  </td>
                  <td className="p-3 text-xs text-stone">
                    {fmtNZ(b.pickupDate)}<br />{fmtNZTime(b.pickupDate)} - {b.pickupLocation.name}
                  </td>
                  <td className="p-3 text-xs text-stone">
                    {fmtNZ(b.returnDate)}<br />{fmtNZTime(b.returnDate)}
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className={`rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${STATUS_STYLES[b.status] ?? ""}`}>
                        {b.status}
                      </span>
                      {b.status === "Hired" && b.returnDate < new Date() && (
                        <span className="rounded-sm bg-error/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-error">
                          Overdue
                        </span>
                      )}
                      {b.status === "Reserved" && b.paymentStatus === "unpaid" && (
                        <span className="rounded-sm bg-warning/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-warning">
                          Pending payment
                        </span>
                      )}
                      {b.status === "Cancelled" && refundable > 0 && (
                        <span className="rounded-sm bg-success/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-success">
                          Refund pending
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3 text-right price-mono text-xs">{formatNZD(b.totalAmount)}</td>
                  <td className="p-3 text-right price-mono text-xs">
                    {balanceKind === "due" && (
                      <span className="text-error font-medium">{formatNZD(balanceAmount)}</span>
                    )}
                    {balanceKind === "refund" && (
                      <span className="text-success font-medium">+{formatNZD(balanceAmount)}</span>
                    )}
                    {balanceKind === "none" && <span className="text-stone">-</span>}
                  </td>
                  <td className="p-3 text-right">
                    <Link
                      href={`/admin/bookings/${b.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-rust hover:underline"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        basePath="/admin/bookings"
        baseQuery={{ q: sp.q, status: sp.status, location: sp.location }}
      />
</div>
  );
}
