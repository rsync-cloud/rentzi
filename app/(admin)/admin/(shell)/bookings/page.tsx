import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { BookingsFilters } from "@/components/admin/bookings-filters";
import { Pagination } from "@/components/ui/pagination";

export const metadata = { title: "Bookings" };

const PAGE_SIZE = 30;

const STATUS_STYLES: Record<string, string> = {
  Reserved: "bg-warning/10 text-warning",
  Confirmed: "bg-info/10 text-info",
  Hired: "bg-success/10 text-success",
  Returned: "bg-fog text-stone",
  Closed: "bg-fog text-stone",
  Cancelled: "bg-error/10 text-error",
};

export default async function BookingsListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; location?: string; page?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  const locations = await prisma.location.findMany({ orderBy: { name: "asc" } });

  const where = {
    ...(sp.status ? { status: sp.status } : {}),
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
      },
      orderBy: { createdAt: "desc" },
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
              <th className="p-3">Reference</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Vehicle</th>
              <th className="p-3">Pickup</th>
              <th className="p-3">Return</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {bookings.length === 0 ? (
              <tr><td colSpan={8} className="p-6 text-center text-stone">No bookings match those filters.</td></tr>
            ) : bookings.map((b) => {
              const customerName = b.guestName
                ? b.guestName
                : `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""}`.trim() || "Guest";
              return (
                <tr key={b.id} className="border-t border-fog hover:bg-bone/40">
                  <td className="p-3 price-mono text-xs">{b.reference}</td>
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
                    <span className={`rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${STATUS_STYLES[b.status] ?? ""}`}>
                      {b.status}
                    </span>
                  </td>
                  <td className="p-3 text-right price-mono text-xs">{formatNZD(b.totalAmount)}</td>
                  <td className="p-3 text-right">
                    <Link href={`/admin/bookings/${b.id}`} className="text-xs font-medium text-rust hover:underline">View</Link>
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
