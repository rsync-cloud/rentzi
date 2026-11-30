import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getVehicleMaintenanceData } from "@/lib/admin/maintenance-data";
import { formatNZD, formatDate } from "@/lib/format";
import { ExpiryUpdateForm } from "@/components/admin/expiry-update-form";
import { ServiceRecordForm } from "@/components/admin/service-record-form";
import { VehicleBlockForm } from "@/components/admin/vehicle-block-form";
import { FieldHint } from "@/components/ui/field-hint";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Vehicle maintenance" };

function getHorizonBadge(date: Date | null, now: Date) {
  if (!date) return null;
  const days = Math.ceil((date.getTime() - now.getTime()) / 86_400_000);
  if (days < 0) return <Badge variant="error">Expired ({Math.abs(days)}d)</Badge>;
  if (days <= 7) return <Badge variant="warning">Due soon ({days}d)</Badge>;
  if (days <= 30) return <Badge variant="default">Within 30 days ({days}d)</Badge>;
  return null;
}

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
  const now = new Date();

  const candidateDates = [
    vehicle.wofExpiry,
    vehicle.regoExpiry,
    vehicle.serviceDueDate,
    vehicle.inspectionExpiry,
  ].filter((d): d is Date => Boolean(d));

  const earliestDate =
    candidateDates.length > 0
      ? candidateDates.reduce((min, d) => (d.getTime() < min.getTime() ? d : min))
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-fog pb-4">
        <div>
          <Link href="/admin/maintenance" className="text-xs font-medium text-stone hover:text-ink">
            ← Back to maintenance
          </Link>
          <p className="eyebrow mt-2">VEHICLE MAINTENANCE &amp; COMPLIANCE</p>
          <h1 className="mt-1 text-2xl font-display font-semibold text-ink md:text-3xl">
            <span className="price-mono">{vehicle.rego}</span> · {vehicle.make} {vehicle.model}{" "}
            <span className="text-stone">{vehicle.year}</span>
          </h1>
          <p className="mt-1 text-sm text-stone">
            {vehicle.category.name} · {vehicle.location.name} · Status{" "}
            <span className="font-medium text-ink">{vehicle.status}</span> · Odometer{" "}
            <span className="price-mono font-medium text-ink">
              {vehicle.odometer.toLocaleString()} km
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {getHorizonBadge(earliestDate, now)}
          <Link
            href={`/admin/vehicles/${vehicle.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-sm border border-ink bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone"
          >
            View vehicle ↗
          </Link>
          <FieldHint text="Expired = past due date; Due soon = within 7 days; Within 30 days = within the 30-day planning window. Service covers mechanical upkeep; Inspection covers safety & compliance checks." />
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-sm border border-fog bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-stone">
              Service vs. Inspection
            </span>
            <FieldHint text="Service refers to mechanical maintenance and servicing (oil, filters, brakes, service intervals). Inspection refers to safety and compliance checks (WOF, COF, inspection expiry)." />
          </div>
          <p className="mt-1.5 text-sm font-medium text-ink">Mechanical care vs. compliance</p>
          <p className="mt-1 text-xs text-stone">
            Use Service for mechanical work and Inspection/Expiries for WOF, rego, and safety checks.
          </p>
        </div>

        <div className="rounded-sm border border-fog bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-stone">
              Due Soon Logic
            </span>
            <FieldHint text="Dates within 7 days are flagged as Due soon for immediate workshop booking; dates within 30 days appear in the 30-day window; past dates are Expired." />
          </div>
          <p className="mt-1.5 text-sm font-medium text-ink">7d urgent · 30d window</p>
          <p className="mt-1 text-xs text-stone">
            Past date = Expired · Within 7 days = Due soon · Within 30 days = 30-day window.
          </p>
        </div>

        <div className="rounded-sm border border-fog bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-stone">
              Availability &amp; Blocks
            </span>
            <FieldHint text="Adding a block excludes the vehicle from customer search and booking conflicts for those dates; clicking Unblock removes it immediately." />
          </div>
          <p className="mt-1.5 text-sm font-medium text-ink">
            {blocks.length} block{blocks.length === 1 ? "" : "s"} · {serviceHistory.length} service log{serviceHistory.length === 1 ? "" : "s"}
          </p>
          <p className="mt-1 text-xs text-stone">
            All expiry updates, service logs, and block changes update fleet state immediately.
          </p>
        </div>
      </section>

      <section className="rounded-sm border border-fog bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="eyebrow">EXPIRY &amp; COMPLIANCE DATES</h2>
          <FieldHint text="Update WOF expiry, registration expiry, service due date/odometer, inspection expiry, and current vehicle odometer." />
        </div>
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
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-sm border border-fog bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="eyebrow">LOG SERVICE / INSPECTION RECORD</h2>
            <FieldHint text="Record completed mechanical services or inspections with odometer, cost, provider, and notes." />
          </div>
          <ServiceRecordForm
            vehicleId={vehicle.id}
            currentOdometer={vehicle.odometer}
            canWrite={canWrite}
          />
        </section>

        <section className="rounded-sm border border-fog bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="eyebrow">ADD VEHICLE BLOCK</h2>
            <FieldHint text="Blocks exclude this vehicle from bookings (maintenance, hold, relocation) across the selected dates." />
          </div>
          <VehicleBlockForm vehicleId={vehicle.id} canWrite={canWrite} />
        </section>
      </div>

      <section className="rounded-sm border border-fog bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="eyebrow">SERVICE HISTORY</p>
          <span className="text-xs text-stone">{serviceHistory.length} total</span>
        </div>
        {serviceHistory.length === 0 ? (
          <p className="text-sm text-stone">No service records yet.</p>
        ) : (
          <div className="overflow-x-auto">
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
                    <td className="px-2 py-1.5 text-xs text-stone whitespace-nowrap">
                      {formatDate(s.date)}
                    </td>
                    <td className="px-2 py-1.5 text-ink">{s.type}</td>
                    <td className="px-2 py-1.5 text-right price-mono text-xs text-stone whitespace-nowrap">
                      {s.odometer.toLocaleString()} km
                    </td>
                    <td className="px-2 py-1.5 text-right price-mono text-xs whitespace-nowrap">
                      {formatNZD(s.cost)}
                    </td>
                    <td className="px-2 py-1.5 text-xs text-stone">{s.provider ?? "-"}</td>
                    <td className="px-2 py-1.5 text-xs text-stone">{s.notes ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-sm border border-fog bg-white p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="eyebrow">ACTIVE &amp; UPCOMING BLOCKS</p>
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
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-3 border-b border-fog/60 pb-2"
                >
                  <div className="min-w-0">
                    <p className="text-ink">
                      {b.reason}
                      {isOngoing && (
                        <span className="ml-2 rounded-sm bg-warning/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-warning">
                          Ongoing
                        </span>
                      )}
                      {isPast && (
                        <span className="ml-2 rounded-sm bg-fog px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-stone">
                          Ended
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-stone">
                      {formatDate(b.startDate)} to {formatDate(b.endDate)}
                    </p>
                  </div>
                  {canWrite ? (
                    <form action={`/api/admin/maintenance/blocks/${b.id}/delete`} method="POST">
                      <button
                        type="submit"
                        className="shrink-0 rounded-sm border border-error px-3 py-1 text-xs font-medium text-error hover:bg-error hover:text-white"
                      >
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
