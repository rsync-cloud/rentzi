import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";
import { AllocateVehicleForm } from "@/components/admin/allocate-vehicle-form";

export const metadata = { title: "Unallocated bookings" };

export default async function UnallocatedPage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const unallocated = await prisma.booking.findMany({
    where: {
      vehicleId: null,
      status: { in: ["Reserved", "Confirmed"] },
    },
    include: {
      category: true,
      pickupLocation: true,
    },
    orderBy: { pickupDate: "asc" },
  });

  const vehicles = await prisma.vehicle.findMany({
    where: { archived: false, status: "Available" },
    include: { location: true },
    orderBy: { rego: "asc" },
  });

  // For each unallocated booking, find vehicles in the right category that are free
  // during the booking window (no overlapping booking).
  const suggestions: Record<string, string[]> = {};
  for (const b of unallocated) {
    const categoryVehicles = vehicles.filter((v) => v.categoryId === b.categoryId);
    if (categoryVehicles.length === 0) { suggestions[b.id] = []; continue; }
    const conflicts = await prisma.booking.findMany({
      where: {
        vehicleId: { in: categoryVehicles.map((v) => v.id) },
        status: { notIn: ["Cancelled"] },
        AND: [
          { pickupDate: { lt: b.returnDate } },
          { returnDate: { gt: b.pickupDate } },
        ],
      },
      select: { vehicleId: true },
    });
    const busyIds = new Set(conflicts.map((c) => c.vehicleId));
    suggestions[b.id] = categoryVehicles.filter((v) => !busyIds.has(v.id)).map((v) => v.id);
  }

  const allVehicleOptions = vehicles.map((v) => ({
    id: v.id,
    rego: v.rego,
    make: v.make,
    model: v.model,
    location: v.location.name,
  }));

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">OPERATIONS</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Unallocated bookings</h1>
        <p className="mt-1 text-sm text-stone">
          {unallocated.length} draft {unallocated.length === 1 ? "booking" : "bookings"} awaiting a vehicle
        </p>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-fog pb-2">
        <Link href="/admin/bookings" className="rounded-sm border border-fog px-3 py-1.5 text-xs font-medium text-stone hover:border-stone hover:text-ink">
          All bookings
        </Link>
        <Link href="/admin/bookings/unallocated" className="rounded-sm bg-bone px-3 py-1.5 text-xs font-medium text-ink">
          Unallocated
        </Link>
      </div>

      {unallocated.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          Nothing awaiting allocation.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-fog bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Category</th>
                <th className="p-3">Dates</th>
                <th className="p-3">Pickup</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3">Allocate</th>
              </tr>
            </thead>
            <tbody>
              {unallocated.map((b) => (
                <tr key={b.id} className="border-t border-fog">
                  <td className="p-3 price-mono text-xs">
                    <Link href={`/admin/bookings/${b.id}`} className="text-rust hover:underline">{b.reference}</Link>
                  </td>
                  <td className="p-3 text-ink">{b.guestName ?? "Guest"}</td>
                  <td className="p-3 text-xs text-stone">{b.category.name}</td>
                  <td className="p-3 text-xs text-stone">{fmtNZ(b.pickupDate)} - {fmtNZ(b.returnDate)}</td>
                  <td className="p-3 text-xs text-stone">{b.pickupLocation.name}</td>
                  <td className="p-3 text-right price-mono text-xs">{formatNZD(b.totalAmount)}</td>
                  <td className="p-3">
                    {auth.role === "read_only" ? (
                      <span className="text-xs text-stone">Read-only</span>
                    ) : (
                      <AllocateVehicleForm
                        bookingId={b.id}
                        vehicles={allVehicleOptions}
                        suggestedIds={suggestions[b.id] ?? []}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
