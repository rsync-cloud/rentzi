import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { nzDayRange } from "@/lib/admin/nz-range";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { PickupRowActions } from "@/components/admin/pickup-row-actions";
import { SortableTh } from "@/components/admin/sortable-th";

export const metadata = { title: "Pickups & returns" };

export default async function PickupsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; location?: string; sort?: string; dir?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const tab = sp.tab === "returns" ? "returns" : "pickups";
  const sort = sp.sort ?? (tab === "pickups" ? "pickupDate" : "returnDate");
  const dir: "asc" | "desc" = sp.dir === "desc" ? "desc" : "asc";
  const sortParams = { tab: sp.tab, location: sp.location };
  const { start: todayStart, end: tomorrowStart } = nzDayRange();
  const now = new Date();

  const locations = await prisma.location.findMany({ orderBy: { name: "asc" } });
  const locationFilter = sp.location ? { name: sp.location } : undefined;

  const bookings = await prisma.booking.findMany({
    where:
      tab === "pickups"
        ? {
            pickupDate: { gte: todayStart, lt: tomorrowStart },
            status: { in: ["Confirmed", "Hired"] },
            ...(locationFilter ? { pickupLocation: locationFilter } : {}),
          }
        : {
            returnDate: { gte: todayStart, lt: tomorrowStart },
            status: { in: ["Confirmed", "Hired", "Overdue", "Returned"] },
            ...(locationFilter ? { returnLocation: locationFilter } : {}),
          },
    include: {
      vehicle: true,
      pickupLocation: true,
      returnLocation: true,
    },
    orderBy:
      sort === "customer" ? { guestName: dir }
      : sort === "vehicle" ? { vehicle: { rego: dir } }
      : sort === "location" ? (tab === "pickups" ? { pickupLocation: { name: dir } } : { returnLocation: { name: dir } })
      : sort === "reference" ? { reference: dir }
      : sort === "status" ? { status: dir }
      : sort === "total" ? { totalAmount: dir }
      : tab === "pickups" ? { pickupDate: dir } : { returnDate: dir },
  });

  const canWrite = auth.role !== "read_only";

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">OPERATIONS</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Today&rsquo;s schedule</h1>
        <p className="mt-1 text-sm text-stone">{fmtNZ(now)}</p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-sm border border-fog bg-white p-1">
          <Link href="/admin/pickups" className={`rounded-sm px-3 py-1.5 text-xs font-medium ${tab === "pickups" ? "bg-rust text-white" : "text-stone hover:text-ink"}`}>
            Pickups ({tab === "pickups" ? bookings.length : "..."})
          </Link>
          <Link href="/admin/pickups?tab=returns" className={`rounded-sm px-3 py-1.5 text-xs font-medium ${tab === "returns" ? "bg-rust text-white" : "text-stone hover:text-ink"}`}>
            Returns
          </Link>
        </div>
        <div className="flex gap-1 text-xs">
          <Link href={tab === "pickups" ? "/admin/pickups" : "/admin/pickups?tab=returns"} className={`rounded-sm border px-3 py-1 ${!sp.location ? "border-bush bg-bush text-bone" : "border-fog text-stone"}`}>All locations</Link>
          {locations.map((l) => {
            const href = tab === "pickups" ? `/admin/pickups?location=${l.name}` : `/admin/pickups?tab=returns&location=${l.name}`;
            return (
              <Link key={l.id} href={href} className={`rounded-sm border px-3 py-1 ${sp.location === l.name ? "border-bush bg-bush text-bone" : "border-fog text-stone hover:border-stone"}`}>
                {l.name}
              </Link>
            );
          })}
        </div>
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          Nothing scheduled for today{sp.location ? ` in ${sp.location}` : ""}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-fog bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
              <tr>
                <SortableTh label="Time" column="time" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/pickups" />
                <SortableTh label="Customer" column="customer" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/pickups" />
                <SortableTh label="Vehicle" column="vehicle" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/pickups" />
                <SortableTh label="Location" column="location" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/pickups" />
                <SortableTh label="Reference" column="reference" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/pickups" />
                <SortableTh label="Status" column="status" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/pickups" />
                <SortableTh label="Total" column="total" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/pickups" align="right" />
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                const scheduledAt = tab === "pickups" ? b.pickupDate : b.returnDate;
                const scheduledTime = tab === "pickups" ? b.pickupTime : b.returnTime;
                const location = tab === "pickups" ? b.pickupLocation : b.returnLocation;
                const isLate = tab === "returns" && scheduledAt < now && (b.status === "Hired" || b.status === "Overdue");
                return (
                  <tr key={b.id} className={`border-t border-fog ${isLate ? "bg-error/5" : ""}`}>
                    <td className="p-3 price-mono text-xs">
                      {scheduledTime}
                      {isLate && <span className="ml-2 rounded-sm bg-error/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-error">Late</span>}
                    </td>
                    <td className="p-3">
                      <p className="text-ink">{b.guestName ?? "Guest"}</p>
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
                    <td className="p-3 text-xs text-stone">{location.name}</td>
                    <td className="p-3 price-mono text-xs">
                      <Link href={`/admin/bookings/${b.id}`} className="text-rust hover:underline">{b.reference}</Link>
                    </td>
                    <td className="p-3">
                      <span className={`rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                        b.status === "Confirmed" ? "bg-info/10 text-info"
                        : b.status === "Overdue" ? "bg-error/10 text-error"
                        : b.status === "Hired" ? "bg-success/10 text-success"
                        : "bg-fog text-stone"
                      }`}>{b.status}</span>
                    </td>
                    <td className="p-3 text-right price-mono text-xs">{formatNZD(b.totalAmount)}</td>
                    <td className="p-3 text-right">
                      <PickupRowActions
                        booking={{
                          id: b.id,
                          reference: b.reference,
                          status: b.status,
                          vehicleName: b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : "Unallocated",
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
