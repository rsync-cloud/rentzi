import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getVehicleMaintenanceData } from "@/lib/admin/maintenance-data";
import { formatNZD, formatDate } from "@/lib/format";
import { ExpiryUpdateForm } from "@/components/admin/expiry-update-form";
import { ServiceRecordForm } from "@/components/admin/service-record-form";
import { VehicleBlockForm } from "@/components/admin/vehicle-block-form";

export const metadata = { title: "Vehicle maintenance" };

export default async function VehicleMaintenanceDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const { id } = await params;
  const data = await getVehicleMaintenanceData(id);
  if (!data) notFound();
  const { vehicle, serviceHistory, blocks } = data;
  const canWrite = auth.role !== "read_only";

  return (
    <div className="space-y-6">
      <Link href="/admin/maintenance" className="text-xs text-stone hover:text-ink">Back to maintenance</Link>

      <header>
        <p className="eyebrow">MAINTENANCE</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">
          <span className="price-mono">{vehicle.rego}</span> — {vehicle.make} {vehicle.model} <span className="text-stone">{vehicle.year}</span>
        </h1>
        <p className="mt-1 text-sm text-stone">{vehicle.category.name} - {vehicle.location.name} - Status {vehicle.status}</p>
      </header>

      <ExpiryUpdateForm
        key={`exp-${vehicle.id}-${vehicle.wofExpiry?.getTime() ?? 0}-${vehicle.regoExpiry?.getTime() ?? 0}-${vehicle.serviceDueDate?.getTime() ?? 0}-${vehicle.inspectionExpiry?.getTime() ?? 0}-${vehicle.odometer}`}
        vehicleId={vehicle.id}
        canWrite={canWrite}
        initial={{
          wofExpiry: vehicle.wofExpiry?.toISOString().slice(0, 10) ?? "",
          regoExpiry: vehicle.regoExpiry?.toISOString().slice(0, 10) ?? "",
          serviceDueDate: vehicle.serviceDueDate?.toISOString().slice(0, 10) ?? "",
          serviceDueOdometer: vehicle.serviceDueOdometer ? String(vehicle.serviceDueOdometer) : "",
          inspectionExpiry: vehicle.inspectionExpiry?.toISOString().slice(0, 10) ?? "",
          odometer: String(vehicle.odometer),
        }}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <ServiceRecordForm vehicleId={vehicle.id} currentOdometer={vehicle.odometer} canWrite={canWrite} />
        <VehicleBlockForm vehicleId={vehicle.id} canWrite={canWrite} />
      </div>

      <section className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-3">SERVICE HISTORY</p>
        {serviceHistory.length === 0 ? (
          <p className="text-sm text-stone">No service records yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs uppercase tracking-wider text-stone">
              <tr>
                <th className="px-2 pb-2 text-left">Date</th>
                <th className="px-2 pb-2 text-left">Type</th>
                <th className="px-2 pb-2 text-right">Odometer</th>
                <th className="px-2 pb-2 text-right">Cost</th>
                <th className="px-2 pb-2 text-left">Provider</th>
                <th className="px-2 pb-2 text-left">Notes</th>
              </tr>
            </thead>
            <tbody>
              {serviceHistory.map((s) => (
                <tr key={s.id} className="border-t border-fog/60">
                  <td className="px-2 py-1.5 text-xs text-stone whitespace-nowrap">{formatDate(s.date)}</td>
                  <td className="px-2 py-1.5 text-ink">{s.type}</td>
                  <td className="px-2 py-1.5 text-right price-mono text-xs text-stone whitespace-nowrap">{s.odometer.toLocaleString()} km</td>
                  <td className="px-2 py-1.5 text-right price-mono text-xs whitespace-nowrap">{formatNZD(s.cost)}</td>
                  <td className="px-2 py-1.5 text-xs text-stone">{s.provider ?? "-"}</td>
                  <td className="px-2 py-1.5 text-xs text-stone">{s.notes ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="rounded-sm border border-fog bg-white p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="eyebrow">ACTIVE & UPCOMING BLOCKS</p>
          <p className="text-xs text-stone">{blocks.length} total</p>
        </div>
        {blocks.length === 0 ? (
          <p className="text-sm text-stone">
            No active or upcoming blocks. A vehicle with no blocks appears in searches for its available dates.
          </p>
        ) : (
          <ul className="space-y-2 text-sm">
            {blocks.map((b) => {
              const isPast = b.endDate < new Date();
              const isOngoing = b.startDate <= new Date() && b.endDate >= new Date();
              return (
                <li key={b.id} className="flex items-center justify-between gap-3 border-b border-fog/60 pb-2">
                  <div className="min-w-0">
                    <p className="text-ink">
                      {b.reason}
                      {isOngoing && <span className="ml-2 rounded-sm bg-warning/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-warning">Ongoing</span>}
                      {isPast && <span className="ml-2 rounded-sm bg-fog px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-stone">Ended</span>}
                    </p>
                    <p className="text-xs text-stone">
                      {formatDate(b.startDate)} to {formatDate(b.endDate)}
                    </p>
                  </div>
                  {canWrite ? (
                    <form action={`/api/admin/maintenance/blocks/${b.id}/delete`} method="POST">
                      <button type="submit" className="shrink-0 rounded-sm border border-error px-3 py-1 text-xs font-medium text-error hover:bg-error hover:text-white">
                        Unblock
                      </button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-[11px] text-stone">
          Click <strong>Unblock</strong> to remove a block immediately. The vehicle becomes available for those dates on the next search.
        </p>
      </section>
    </div>
  );
}
