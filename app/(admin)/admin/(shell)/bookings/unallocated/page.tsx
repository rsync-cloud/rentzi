export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";
import { getBookingBufferMinutes } from "@/lib/settings";
import { AllocateVehicleForm } from "@/components/admin/allocate-vehicle-form";
import { FieldHint } from "@/components/ui/field-hint";

export const metadata = { title: "Unallocated bookings" };

export default async function UnallocatedPage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const [unallocated, vehicles, bufferMinutes] = await Promise.all([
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

  const allVehicleOptions = vehicles.map((v) => ({
    id: v.id,
    rego: v.rego,
    make: v.make,
    model: v.model,
    location: v.location.name,
    categoryName: v.category.name,
  }));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">OPERATIONS</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Unallocated bookings
          </h1>
          <p className="mt-1 text-sm text-stone">
            {unallocated.length} {unallocated.length === 1 ? "booking" : "bookings"} awaiting fleet vehicle assignment (matching category or cross-category upgrade/swap)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/bookings/new"
            className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
          >
            + New booking
          </Link>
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

      {unallocated.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
          <h2 className="font-display text-lg font-semibold text-ink">
            All bookings allocated
          </h2>
          <p className="mt-1 text-xs text-stone">
            There are no reserved or confirmed bookings awaiting a vehicle right now.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
              <tr>
                <th className="p-3.5">Reference</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Booked Category</th>
                <th className="p-3.5">Dates</th>
                <th className="p-3.5">Pickup</th>
                <th className="p-3.5 text-right">Total</th>
                <th className="p-3.5">
                  <span className="inline-flex items-center">
                    Allocate
                    <FieldHint text="★ Starred vehicles match the booked category and are free. You can also assign any free vehicle from another category." />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/70">
              {unallocated.map((b) => {
                const suggestedCount = (suggestions[b.id] ?? []).length;
                return (
                  <tr key={b.id} className="transition-colors hover:bg-bone/30">
                    <td className="whitespace-nowrap p-3.5 price-mono text-xs">
                      <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-rust hover:underline">
                        {b.reference}
                      </Link>
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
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
