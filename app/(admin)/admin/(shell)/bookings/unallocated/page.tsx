export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";

function fmtShortNzDate(date: Date | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }).format(date);
}
import { getBookingBufferMinutes } from "@/lib/settings";
import { AllocateVehicleForm } from "@/components/admin/allocate-vehicle-form";
import { UnallocatedFilters } from "@/components/admin/unallocated-filters";
import { SortableTh } from "@/components/admin/sortable-th";
import { FieldHint } from "@/components/ui/field-hint";

export const metadata = { title: "Unallocated bookings" };

export default async function UnallocatedPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    category?: string;
    location?: string;
    availability?: string;
    sort?: string;
    dir?: string;
  }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const q = sp.q?.trim().toLowerCase() ?? "";
  const statusFilter = sp.status === "Reserved" || sp.status === "Confirmed" ? sp.status : "";
  const categoryFilter = sp.category?.trim() ?? "";
  const locationFilter = sp.location?.trim() ?? "";
  const availabilityFilter =
    sp.availability === "ready" || sp.availability === "none" ? sp.availability : "";
  const sort = sp.sort ?? "pickup";
  const dir: "asc" | "desc" = sp.dir === "desc" ? "desc" : "asc";

  const sortParams = {
    q: sp.q,
    status: sp.status,
    category: sp.category,
    location: sp.location,
    availability: sp.availability,
  };

  const [unallocated, vehicles, bufferMinutes, vehicleBookings] = await Promise.all([
    prisma.booking.findMany({
      where: {
        vehicleId: null,
        status: { in: ["Reserved", "Confirmed"] },
      },
      include: {
        category: true,
        pickupLocation: true,
      },
      orderBy: { pickupDate: "asc" },
    }),
    prisma.vehicle.findMany({
      where: { archived: false, status: "Available" },
      include: { location: true, category: true },
      orderBy: { rego: "asc" },
    }),
    getBookingBufferMinutes(),
    prisma.booking.findMany({
      where: {
        vehicleId: { not: null },
        status: { notIn: ["Cancelled"] },
      },
      select: {
        vehicleId: true,
        pickupDate: true,
        returnDate: true,
      },
      orderBy: { pickupDate: "asc" },
    }),
  ]);

  const bufferMs = bufferMinutes * 60_000;

  const suggestions: Record<string, string[]> = {};
  for (const b of unallocated) {
    const categoryVehicles = vehicles.filter((v) => v.categoryId === b.categoryId);
    if (categoryVehicles.length === 0) {
      suggestions[b.id] = [];
      continue;
    }
    const candidateIds = categoryVehicles.map((v) => v.id);
    const expandedPickup = new Date(b.pickupDate.getTime() - bufferMs);
    const expandedReturn = new Date(b.returnDate.getTime() + bufferMs);

    const [conflicts, blocks] = await Promise.all([
      prisma.booking.findMany({
        where: {
          vehicleId: { in: candidateIds },
          status: { notIn: ["Cancelled"] },
          AND: [
            { pickupDate: { lt: expandedReturn } },
            { returnDate: { gt: expandedPickup } },
          ],
        },
        select: { vehicleId: true },
      }),
      prisma.vehicleBlock.findMany({
        where: {
          vehicleId: { in: candidateIds },
          AND: [
            { startDate: { lt: b.returnDate } },
            { endDate: { gt: b.pickupDate } },
          ],
        },
        select: { vehicleId: true },
      }),
    ]);

    const busyIds = new Set([
      ...conflicts.map((c) => c.vehicleId),
      ...blocks.map((bl) => bl.vehicleId),
    ]);
    suggestions[b.id] = categoryVehicles.filter((v) => !busyIds.has(v.id)).map((v) => v.id);
  }

  const categoryOptions = Array.from(new Set(unallocated.map((b) => b.category.name))).sort();
  const locationOptions = Array.from(new Set(unallocated.map((b) => b.pickupLocation.name))).sort();

  const filtered = unallocated.filter((b) => {
    if (statusFilter && b.status !== statusFilter) return false;
    if (categoryFilter && b.category.name !== categoryFilter) return false;
    if (locationFilter && b.pickupLocation.name !== locationFilter) return false;

    const suggestedCount = (suggestions[b.id] ?? []).length;
    if (availabilityFilter === "ready" && suggestedCount === 0) return false;
    if (availabilityFilter === "none" && suggestedCount > 0) return false;

    if (q) {
      const hay = [
        b.reference,
        b.guestName ?? "",
        b.guestEmail ?? "",
        b.guestPhone ?? "",
        b.category.name,
        b.pickupLocation.name,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  filtered.sort((a, b) => {
    let diff = 0;
    if (sort === "reference") {
      diff = a.reference.localeCompare(b.reference);
    } else if (sort === "customer") {
      diff = (a.guestName ?? "Guest").localeCompare(b.guestName ?? "Guest");
    } else if (sort === "category") {
      diff = a.category.name.localeCompare(b.category.name);
    } else if (sort === "location") {
      diff = a.pickupLocation.name.localeCompare(b.pickupLocation.name);
    } else if (sort === "return") {
      diff = a.returnDate.getTime() - b.returnDate.getTime();
    } else if (sort === "total") {
      diff = a.totalAmount - b.totalAmount;
    } else {
      diff = a.pickupDate.getTime() - b.pickupDate.getTime();
    }
    return dir === "asc" ? diff : -diff;
  });

  const readyCount = unallocated.filter((b) => (suggestions[b.id] ?? []).length > 0).length;
  const noMatchCount = unallocated.length - readyCount;
  const isFiltered = Boolean(q || statusFilter || categoryFilter || locationFilter || availabilityFilter);

  const nowMs = Date.now();
  const lastDropByVehicle = new Map<string, Date>();
  const nextPickupByVehicle = new Map<string, Date>();

  for (const row of vehicleBookings) {
    if (!row.vehicleId) continue;
    if (row.returnDate.getTime() <= nowMs) {
      const prev = lastDropByVehicle.get(row.vehicleId);
      if (!prev || row.returnDate.getTime() > prev.getTime()) {
        lastDropByVehicle.set(row.vehicleId, row.returnDate);
      }
    }
    if (row.pickupDate.getTime() >= nowMs) {
      const next = nextPickupByVehicle.get(row.vehicleId);
      if (!next || row.pickupDate.getTime() < next.getTime()) {
        nextPickupByVehicle.set(row.vehicleId, row.pickupDate);
      }
    }
  }

  const allVehicleOptions = vehicles.map((v) => ({
    id: v.id,
    rego: v.rego,
    make: v.make,
    model: v.model,
    location: v.location.name,
    categoryName: v.category.name,
    lastDropLabel: fmtShortNzDate(lastDropByVehicle.get(v.id)),
    nextPickupLabel: fmtShortNzDate(nextPickupByVehicle.get(v.id)),
  }));

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-white/10 bg-gradient-to-r from-[#0B3048] via-[#0C3C57] to-[#0E5468] p-6 text-white shadow-[0_14px_34px_-16px_rgba(11,48,72,0.5)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
              Operations
            </p>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white md:text-3xl">
              Unallocated bookings
            </h1>
            <p className="mt-1.5 text-sm text-white/75">
              Reserved or confirmed category bookings awaiting fleet vehicle assignment.
            </p>
          </div>
          {auth.role !== "read_only" && (
            <Link
              href="/admin/bookings/new"
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-[#B9F12F] px-5 text-sm font-bold text-[#0B3048] shadow-xs transition-colors hover:bg-[#a9df24]"
            >
              + New booking
            </Link>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-semibold text-white tabular-nums">
            {unallocated.length} awaiting assignment
          </span>
          {isFiltered && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/60 bg-sky-400/20 px-3 py-1 font-semibold text-sky-100 tabular-nums">
              {filtered.length} matching filters
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-400/20 px-3 py-1 font-semibold text-emerald-100 tabular-nums">
            {readyCount} with suggested vehicle
          </span>
          {noMatchCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-1 font-semibold text-amber-100 tabular-nums">
              {noMatchCount} needing manual swap
            </span>
          )}
          {isFiltered && (
            <Link
              href="/admin/bookings/unallocated"
              className="ml-auto font-semibold text-[#B9F12F] hover:underline"
            >
              Clear filters
            </Link>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-fog bg-white p-2.5 shadow-xs">
        <span className="inline-flex items-center">
          <Link
            href="/admin/bookings"
            className="rounded-full px-4 py-1.5 text-xs font-semibold text-stone transition-colors hover:bg-bone hover:text-ink"
          >
            All bookings
          </Link>
          <FieldHint text="View the full booking ledger across all statuses and assigned vehicles." />
        </span>
        <span className="inline-flex items-center">
          <Link
            href="/admin/bookings/unallocated"
            className="rounded-full bg-rust px-4 py-1.5 text-xs font-semibold text-white shadow-2xs"
          >
            Unallocated ({unallocated.length})
          </Link>
          <FieldHint text="Reserved or confirmed category bookings awaiting physical vehicle assignment." />
        </span>
      </div>

      {unallocated.length > 0 && (
        <UnallocatedFilters categories={categoryOptions} locations={locationOptions} />
      )}

      {unallocated.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
          <h2 className="font-display text-lg font-semibold text-ink">
            All bookings allocated
          </h2>
          <p className="mt-1 text-xs text-stone">
            There are no reserved or confirmed bookings awaiting a vehicle right now.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
          <h2 className="font-display text-lg font-semibold text-ink">
            No matching unallocated bookings
          </h2>
          <p className="mt-1 text-xs text-stone">
            No bookings matched your current search or filter criteria.
          </p>
          <Link
            href="/admin/bookings/unallocated"
            className="mt-4 inline-flex h-10 items-center justify-center rounded-full border border-fog bg-bone px-4 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
          >
            Clear all filters
          </Link>
        </div>
      ) : (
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
                  basePath="/admin/bookings/unallocated"
                />
                <th className="p-3.5">Status</th>
                <SortableTh
                  label="Customer"
                  column="customer"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/bookings/unallocated"
                />
                <SortableTh
                  label="Booked Category"
                  column="category"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/bookings/unallocated"
                />
                <SortableTh
                  label="Dates"
                  column="pickup"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/bookings/unallocated"
                />
                <SortableTh
                  label="Pickup"
                  column="location"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/bookings/unallocated"
                />
                <SortableTh
                  label="Total"
                  column="total"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/bookings/unallocated"
                  align="right"
                />
                <th className="p-3.5">
                  <span className="inline-flex items-center">
                    Allocated Vehicle
                    <FieldHint text="★ Starred vehicles match the booked category and are free. You can also assign any free vehicle from another category." />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/70">
              {filtered.map((b) => {
                const suggestedCount = (suggestions[b.id] ?? []).length;
                return (
                  <tr key={b.id} className="transition-colors hover:bg-bone/30">
                    <td className="whitespace-nowrap p-3.5 price-mono text-xs">
                      <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-rust hover:underline">
                        {b.reference}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap p-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          b.status === "Confirmed"
                            ? "bg-sky-100 text-sky-900"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="p-3.5 font-medium text-ink">{b.guestName ?? "Guest"}</td>
                    <td className="p-3.5">
                      <span className="rounded-full bg-bone px-2.5 py-0.5 text-xs font-medium text-ink">
                        {b.category.name}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-3.5 text-xs text-stone">
                      {fmtNZ(b.pickupDate)} &rarr; {fmtNZ(b.returnDate)}
                    </td>
                    <td className="whitespace-nowrap p-3.5 text-xs text-stone">{b.pickupLocation.name}</td>
                    <td className="whitespace-nowrap p-3.5 text-right price-mono text-xs font-semibold text-ink">
                      {formatNZD(b.totalAmount)}
                    </td>
                    <td className="p-3.5">
                      {auth.role === "read_only" ? (
                        <span className="rounded-full bg-fog px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-stone">
                          Read-only
                        </span>
                      ) : (
                        <AllocateVehicleForm
                          bookingId={b.id}
                          vehicles={allVehicleOptions}
                          suggestedIds={suggestions[b.id] ?? []}
                          suggestedCount={suggestedCount}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
