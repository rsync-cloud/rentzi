export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { nzDayRangeForDate, nzTodayString } from "@/lib/admin/nz-range";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";
import { PickupRowActions } from "@/components/admin/pickup-row-actions";
import { SortableTh } from "@/components/admin/sortable-th";
import { PickupsFilters } from "@/components/admin/pickups-filters";

export const metadata = { title: "Day's Schedule" };

export default async function PickupsPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    location?: string;
    date?: string;
    q?: string;
    sort?: string;
    dir?: string;
  }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const tab = sp.tab === "returns" ? "returns" : "pickups";
  const sort = sp.sort ?? (tab === "pickups" ? "pickupDate" : "returnDate");
  const dir: "asc" | "desc" = sp.dir === "desc" ? "desc" : "asc";
  const q = sp.q?.trim().slice(0, 80) ?? "";

  const todayDate = nzTodayString();
  const {
    date: selectedDate,
    start: dayStart,
    end: dayEnd,
    isValidInput: isValidDateInput,
  } = nzDayRangeForDate(sp.date);
  const isToday = selectedDate === todayDate;
  const now = new Date();

  const locations = await prisma.location.findMany({ orderBy: { name: "asc" } });
  const validLocationNames = new Set(locations.map((l) => l.name));
  const selectedLocation =
    sp.location && validLocationNames.has(sp.location) ? sp.location : "";
  const locationFilter = selectedLocation ? { name: selectedLocation } : undefined;

  const searchFilter = q
    ? {
        OR: [
          { reference: { contains: q, mode: "insensitive" as const } },
          { guestName: { contains: q, mode: "insensitive" as const } },
          { guestEmail: { contains: q, mode: "insensitive" as const } },
          { guestPhone: { contains: q, mode: "insensitive" as const } },
          { vehicle: { rego: { contains: q, mode: "insensitive" as const } } },
          { vehicle: { make: { contains: q, mode: "insensitive" as const } } },
          { vehicle: { model: { contains: q, mode: "insensitive" as const } } },
        ],
      }
    : undefined;

  const sortParams = {
    tab: sp.tab,
    location: selectedLocation || undefined,
    date: isToday ? undefined : selectedDate,
    q: q || undefined,
  };

  const pickupsWhere = {
    pickupDate: { gte: dayStart, lt: dayEnd },
    status: { in: ["Confirmed", "Hired"] },
    ...(locationFilter ? { pickupLocation: locationFilter } : {}),
    ...(searchFilter ?? {}),
  };

  const returnsWhere = {
    returnDate: { gte: dayStart, lt: dayEnd },
    status: { in: ["Confirmed", "Hired", "Overdue", "Returned"] },
    ...(locationFilter ? { returnLocation: locationFilter } : {}),
    ...(searchFilter ?? {}),
  };

  const [bookings, pickupsCount, returnsCount] = await Promise.all([
    prisma.booking.findMany({
      where: tab === "pickups" ? pickupsWhere : returnsWhere,
      include: {
        vehicle: true,
        pickupLocation: true,
        returnLocation: true,
      },
      orderBy:
        sort === "customer"
          ? { guestName: dir }
          : sort === "vehicle"
            ? { vehicle: { rego: dir } }
            : sort === "location"
              ? tab === "pickups"
                ? { pickupLocation: { name: dir } }
                : { returnLocation: { name: dir } }
              : sort === "reference"
                ? { reference: dir }
                : sort === "status"
                  ? { status: dir }
                  : sort === "total"
                    ? { totalAmount: dir }
                    : tab === "pickups"
                      ? { pickupDate: dir }
                      : { returnDate: dir },
    }),
    prisma.booking.count({ where: pickupsWhere }),
    prisma.booking.count({ where: returnsWhere }),
  ]);

  const canWrite = auth.role !== "read_only";
  const displayDate = fmtNZ(dayStart);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">OPERATIONS</p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
              Day&rsquo;s Schedule
            </h1>
            <span className="rounded-full bg-rust/10 px-3 py-1 text-xs font-semibold text-rust">
              {pickupsCount} pickup{pickupsCount === 1 ? "" : "s"} &middot; {returnsCount}{" "}
              drop-off{returnsCount === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-1 text-sm text-stone">
            {displayDate}
            {isToday ? " (Today)" : ""}
            {selectedLocation ? ` · ${selectedLocation}` : ""}
            {q ? ` · Matching "${q}"` : ""}
          </p>
        </div>
      </header>

      {!isValidDateInput && sp.date && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950"
        >
          Invalid date &ldquo;{sp.date}&rdquo; ignored &mdash; showing today&rsquo;s schedule (
          {todayDate}).
        </div>
      )}

      <PickupsFilters
        tab={tab}
        pickupsCount={pickupsCount}
        returnsCount={returnsCount}
        locations={locations}
        selectedLocation={selectedLocation}
        selectedDate={selectedDate}
        todayDate={todayDate}
      />

      {bookings.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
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
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <h2 className="mt-3.5 font-display text-lg font-semibold text-ink">
              No {tab === "pickups" ? "pickups" : "drop-offs"} scheduled for {displayDate}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-stone">
              {q
                ? `No ${tab === "pickups" ? "pickups" : "drop-offs"} match "${q}" on this date.`
                : selectedLocation
                  ? `There are no ${tab === "pickups" ? "pickups" : "drop-offs"} scheduled in ${selectedLocation} on this date.`
                  : `No ${tab === "pickups" ? "pickups" : "drop-offs"} are scheduled on this date. Pick another date or switch tabs.`}
            </p>
            {(selectedLocation || !isToday || q) && (
              <Link
                href={tab === "pickups" ? "/admin/pickups" : "/admin/pickups?tab=returns"}
                className="mt-4 rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
              >
                Reset filters
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
              <tr>
                <SortableTh
                  label="Time"
                  column="time"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/pickups"
                />
                <SortableTh
                  label="Customer"
                  column="customer"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/pickups"
                />
                <SortableTh
                  label="Vehicle"
                  column="vehicle"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/pickups"
                />
                <SortableTh
                  label="Location"
                  column="location"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/pickups"
                />
                <SortableTh
                  label="Reference"
                  column="reference"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/pickups"
                />
                <SortableTh
                  label="Status"
                  column="status"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/pickups"
                />
                <SortableTh
                  label="Total"
                  column="total"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/pickups"
                  align="right"
                />
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/70">
              {bookings.map((b) => {
                const scheduledAt = tab === "pickups" ? b.pickupDate : b.returnDate;
                const scheduledTime = tab === "pickups" ? b.pickupTime : b.returnTime;
                const location = tab === "pickups" ? b.pickupLocation : b.returnLocation;
                const isLate =
                  tab === "returns" &&
                  scheduledAt < now &&
                  (b.status === "Hired" || b.status === "Overdue");
                return (
                  <tr
                    key={b.id}
                    className={`transition-colors hover:bg-bone/40 ${isLate ? "bg-rose-50/60" : ""}`}
                  >
                    <td className="p-3 price-mono text-xs font-semibold text-ink">
                      {scheduledTime}
                      {isLate && (
                        <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-900">
                          Late
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <p className="font-medium text-ink">{b.guestName ?? "Guest"}</p>
                      {b.guestPhone && <p className="text-xs text-stone">{b.guestPhone}</p>}
                    </td>
                    <td className="p-3">
                      {b.vehicle ? (
                        <>
                          <p className="font-medium text-ink">
                            {b.vehicle.make} {b.vehicle.model}
                          </p>
                          <p className="price-mono text-xs text-stone">{b.vehicle.rego}</p>
                        </>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                          Unallocated
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-xs text-stone">{location.name}</td>
                    <td className="p-3 price-mono text-xs font-semibold">
                      <Link
                        href={`/admin/bookings/${b.id}`}
                        className="text-rust hover:underline"
                      >
                        {b.reference}
                      </Link>
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          b.status === "Confirmed"
                            ? "bg-sky-100 text-sky-900"
                            : b.status === "Overdue"
                              ? "bg-rose-100 text-rose-900"
                              : b.status === "Hired"
                                ? "bg-emerald-100 text-emerald-900"
                                : "bg-fog text-stone"
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="p-3 text-right price-mono text-xs font-semibold text-ink">
                      {formatNZD(b.totalAmount)}
                    </td>
                    <td className="p-3 text-right">
                      <PickupRowActions
                        booking={{
                          id: b.id,
                          reference: b.reference,
                          status: b.status,
                          vehicleName: b.vehicle
                            ? `${b.vehicle.make} ${b.vehicle.model}`
                            : "Unallocated",
                          vehicleRego: b.vehicle?.rego ?? "-",
                          vehicleOdometer: b.vehicle?.odometer ?? 0,
                          pickupOdometer: b.pickupOdometer,
                          pickupFuelLevel: b.pickupFuelLevel,
                          pickupDateIso: b.pickupDate.toISOString(),
                          returnDateIso: b.returnDate.toISOString(),
                        }}
                        mode={tab === "pickups" ? "pickup" : "return"}
                        canWrite={canWrite}
                      />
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
