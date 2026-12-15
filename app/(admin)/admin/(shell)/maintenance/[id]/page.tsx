export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getVehicleMaintenanceData } from "@/lib/admin/maintenance-data";
import { formatNZD, formatDate } from "@/lib/format";
import { ExpiryUpdateForm } from "@/components/admin/expiry-update-form";
import { ServiceRecordForm } from "@/components/admin/service-record-form";
import { DamageRecordForm } from "@/components/admin/damage-record-form";
import { ServiceNotesCell } from "@/components/admin/service-notes-cell";
import { VehicleBlockForm } from "@/components/admin/vehicle-block-form";
import { FieldHint } from "@/components/ui/field-hint";

export const metadata = { title: "Vehicle maintenance" };

function fmtDateTimeLabel(d: Date): string {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function getHorizonPill(date: Date | null, now: Date) {
  if (!date) return null;
  const days = Math.ceil((date.getTime() - now.getTime()) / 86_400_000);
  if (days < 0) {
    return (
      <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-900">
        Expired ({Math.abs(days)}d)
      </span>
    );
  }
  if (days <= 7) {
    return (
      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
        Due soon ({days}d)
      </span>
    );
  }
  if (days <= 30) {
    return (
      <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-900">
        Within 30 days ({days}d)
      </span>
    );
  }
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

  const totalServiceCost = serviceHistory.reduce((sum, item) => sum + (item.cost ?? 0), 0);

  const activeOrUpcomingBlocks = blocks.filter((b) => b.endDate >= now);
  const blockHistory = blocks.filter((b) => b.endDate < now);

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
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <Link
            href="/admin/maintenance"
            className="inline-flex items-center gap-1 rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-stone transition-colors hover:border-rust hover:text-ink"
          >
            &larr; Back to maintenance
          </Link>
          <p className="eyebrow mt-3 text-rust">VEHICLE MAINTENANCE &amp; COMPLIANCE</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            <span className="price-mono">{vehicle.rego}</span> &middot; {vehicle.make}{" "}
            {vehicle.model} <span className="text-stone">{vehicle.year}</span>
          </h1>
          <p className="mt-1 text-sm text-stone">
            {vehicle.category.name} &middot; {vehicle.location.name} &middot; Status{" "}
            <span className="rounded-full bg-bone px-2.5 py-0.5 text-xs font-semibold text-ink">
              {vehicle.status}
            </span>{" "}
            &middot; Odometer{" "}
            <span className="price-mono font-semibold text-ink">
              {vehicle.odometer.toLocaleString()} km
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {getHorizonPill(earliestDate, now)}
          <Link
            href={`/admin/vehicles/${vehicle.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
          >
            View vehicle &#8599;
          </Link>
          <FieldHint text="Expired = past due date; Due soon = within 7 days; Within 30 days = within the 30-day planning window. Service covers mechanical upkeep; Inspection covers safety & compliance checks." />
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-fog bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone">
              Service vs. Inspection
            </span>
            <FieldHint text="Service refers to mechanical maintenance and servicing (oil, filters, brakes, service intervals). Inspection refers to safety and compliance checks (WOF, COF, inspection expiry)." />
          </div>
          <p className="mt-2 font-display text-base font-semibold text-ink">
            Mechanical care vs. compliance
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone">
            Use Service for mechanical work and Inspection/Expiries for WOF, rego, and safety checks.
          </p>
        </div>

        <div className="rounded-3xl border border-fog bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone">
              Due Soon Logic
            </span>
            <FieldHint text="Dates within 7 days are flagged as Due soon for immediate workshop booking; dates within 30 days appear in the 30-day window; past dates are Expired." />
          </div>
          <p className="mt-2 font-display text-base font-semibold text-ink">
            7d urgent &middot; 30d window
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone">
            Past date = Expired &middot; Within 7 days = Due soon &middot; Within 30 days = 30-day window.
          </p>
        </div>

        <div className="rounded-3xl border border-fog bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone">
              Availability &amp; Blocks
            </span>
            <FieldHint text="Adding a block excludes the vehicle from customer search and booking conflicts for those dates; clicking Unblock removes it immediately and logs an audit entry." />
          </div>
          <p className="mt-2 font-display text-base font-semibold text-ink">
            {activeOrUpcomingBlocks.length} active/upcoming &middot; {serviceHistory.length}{" "}
            service log{serviceHistory.length === 1 ? "" : "s"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone">
            All expiry updates, service/damage logs, and block changes update fleet state immediately.
          </p>
        </div>
      </section>

      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="eyebrow text-rust">EXPIRY &amp; COMPLIANCE DATES</h2>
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
        <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="eyebrow text-rust">LOG SERVICE / INSPECTION RECORD</h2>
            <FieldHint text="Record completed mechanical services or inspections with odometer, cost, provider, and notes." />
          </div>
          <ServiceRecordForm
            vehicleId={vehicle.id}
            currentOdometer={vehicle.odometer}
            canWrite={canWrite}
          />
        </section>

        <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="eyebrow text-rust">ADD VEHICLE BLOCK</h2>
            <FieldHint text="Blocks exclude this vehicle from bookings (maintenance, hold, relocation) across the selected dates." />
          </div>
          <VehicleBlockForm vehicleId={vehicle.id} canWrite={canWrite} />
        </section>
      </div>

      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="eyebrow text-rust">DAMAGE RECORD &amp; PHOTOS</h2>
          <FieldHint text="Log vehicle damage notes, repair costs, and photo URLs or file paths." />
        </div>
        <DamageRecordForm
          vehicleId={vehicle.id}
          currentOdometer={vehicle.odometer}
          canWrite={canWrite}
        />
      </section>

      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow text-rust">SERVICE HISTORY</p>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-bone px-3 py-0.5 text-xs font-semibold text-ink">
              Total cost: <span className="price-mono">{formatNZD(totalServiceCost)}</span>
            </span>
            <span className="rounded-full bg-bone px-3 py-0.5 text-xs font-semibold text-stone">
              {serviceHistory.length} total
            </span>
          </div>
        </div>
        {serviceHistory.length === 0 ? (
          <p className="text-sm text-stone">No service records yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
                <tr>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Type</th>
                  <th className="px-3.5 py-2.5 text-right">Odometer</th>
                  <th className="px-3.5 py-2.5 text-right">Cost</th>
                  <th className="px-3.5 py-2.5">Provider</th>
                  <th className="px-3.5 py-2.5">Notes / Photos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fog/70">
                {serviceHistory.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-bone/30">
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-stone">
                      {formatDate(s.date)}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-ink">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          s.type === "Damage"
                            ? "bg-rose-100 text-rose-900"
                            : "bg-bone text-ink"
                        }`}
                      >
                        {s.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right price-mono text-xs text-stone">
                      {s.odometer.toLocaleString()} km
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right price-mono text-xs font-semibold text-ink">
                      {formatNZD(s.cost)}
                    </td>
                    <td className="px-3.5 py-2.5 text-xs text-stone">{s.provider ?? "&mdash;"}</td>
                    <td className="px-3.5 py-2.5">
                      <ServiceNotesCell notes={s.notes} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-fog bg-bone/60">
                <tr>
                  <td colSpan={3} className="px-3.5 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-stone">
                    Total all costs
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2.5 text-right price-mono text-xs font-bold text-ink">
                    {formatNZD(totalServiceCost)}
                  </td>
                  <td colSpan={2} className="px-3.5 py-2.5 text-xs text-stone">
                    Across {serviceHistory.length} record{serviceHistory.length === 1 ? "" : "s"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-baseline justify-between">
          <p className="eyebrow text-rust">ACTIVE &amp; UPCOMING BLOCKS</p>
          <span className="rounded-full bg-bone px-3 py-0.5 text-xs font-semibold text-stone">
            {activeOrUpcomingBlocks.length} active/upcoming
          </span>
        </div>
        {activeOrUpcomingBlocks.length === 0 ? (
          <p className="text-sm text-stone">
            No active or upcoming blocks. A vehicle with no blocks appears in searches for its available dates.
          </p>
        ) : (
          <ul className="divide-y divide-fog/70 text-sm">
            {activeOrUpcomingBlocks.map((b) => {
              const isOngoing = b.startDate <= now && b.endDate >= now;
              return (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {b.reason}
                      {isOngoing && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                          Ongoing
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-stone">
                      Blocked from {fmtDateTimeLabel(b.startDate)} to {fmtDateTimeLabel(b.endDate)}
                    </p>
                  </div>
                  {canWrite ? (
                    <form action={`/api/admin/maintenance/blocks/${b.id}/delete`} method="POST">
                      <button
                        type="submit"
                        className="shrink-0 rounded-full border border-rose-300 bg-rose-50 px-4 py-1.5 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-600 hover:text-white"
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

        <div className="mt-6 border-t border-fog pt-5">
          <div className="mb-3 flex items-baseline justify-between">
            <p className="eyebrow text-stone">BLOCK HISTORY</p>
            <span className="rounded-full bg-bone px-3 py-0.5 text-xs font-semibold text-stone">
              {blockHistory.length} past
            </span>
          </div>
          {blockHistory.length === 0 ? (
            <p className="text-xs text-stone">No past block history recorded yet.</p>
          ) : (
            <ul className="divide-y divide-fog/70 text-sm">
              {blockHistory.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink">
                      {b.reason}
                      <span className="ml-2 rounded-full bg-fog px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-stone">
                        Ended
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-stone">
                      Blocked from <span className="font-medium text-ink">{fmtDateTimeLabel(b.startDate)}</span> to{" "}
                      <span className="font-medium text-ink">{fmtDateTimeLabel(b.endDate)}</span>
                    </p>
                  </div>
                  {b.createdBy && (
                    <span className="text-[11px] text-stone">By {b.createdBy}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="mt-4 text-xs text-stone">
          Click <strong className="text-ink">Unblock</strong> to remove an active/upcoming block immediately and record an audit log entry.
        </p>
      </section>
    </div>
  );
}
