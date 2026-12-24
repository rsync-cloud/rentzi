export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { formatNZD, formatDate } from "@/lib/format";
import { parseStringArray } from "@/lib/json-array";
import { VehicleArchiveButton } from "@/components/admin/vehicle-archive-button";
import { VehicleGalleryLightbox } from "@/components/admin/vehicle-gallery-lightbox";

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireAdmin();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");
  const { id } = await params;

  const v = await prisma.vehicle.findUnique({
    where: { id },
    include: { category: true, location: true },
  });
  if (!v) notFound();

  const photos = parseStringArray(v.photos);
  const rows: [string, string][] = [
    ["Slug", v.slug],
    ["Rego", v.rego],
    ["Make / model", `${v.make} ${v.model}`],
    ["Year", String(v.year)],
    ["Category", v.category.name],
    ["Type", v.type],
    ["Colour", v.colour ?? "-"],
    ["Seats", String(v.seats)],
    ["Doors", String(v.doors)],
    ["Transmission", v.transmission],
    ["Fuel", v.fuelType],
    ["Branch", v.location.name],
    ["Status", v.status],
    ["Daily rate", formatNZD(v.category.defaultDailyRate)],
    ["Deposit", formatNZD(v.deposit)],
    ["One-way eligible", v.oneWayEligible ? "Yes" : "No"],
    ["Odometer", `${v.odometer.toLocaleString()} km`],
    ["Fuel level", v.fuelLevel],
    ["WOF expiry", v.wofExpiry ? formatDate(v.wofExpiry) : "-"],
    ["Rego expiry", v.regoExpiry ? formatDate(v.regoExpiry) : "-"],
    ["Service due", v.serviceDueDate ? formatDate(v.serviceDueDate) : "-"],
    ["Inspection expiry", v.inspectionExpiry ? formatDate(v.inspectionExpiry) : "-"],
  ];

  return (
    <div className="space-y-5">
      <Link
        href="/admin/vehicles"
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#0B3048]/15 bg-white px-3.5 text-xs font-semibold text-[#0B3048] hover:bg-[#F4F7FA]"
      >
        ← Back to vehicles
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-[#0B3048]/12 bg-gradient-to-r from-[#0B3048] to-[#0E5468] p-5 text-white shadow-[0_16px_40px_-24px_rgba(11,48,72,0.45)] sm:p-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B9F12F]">
            <span className="h-2 w-2 rounded-full bg-[#B9F12F]" aria-hidden="true" />
            <span>FLEET RECORD</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
            {v.make} {v.model} <span className="text-white/75">{v.year}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono font-semibold text-white">
              {v.rego}
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-white/90">
              {v.category.name}
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-white/90">
              {v.location.name}
            </span>
            <span className="rounded-full border border-[#B9F12F]/40 bg-[#B9F12F]/15 px-2.5 py-0.5 font-bold text-[#B9F12F]">
              {v.status}
            </span>
            {v.archived && (
              <span className="rounded-full border border-amber-300/40 bg-amber-400/20 px-2.5 py-0.5 font-bold text-amber-100">
                Archived
              </span>
            )}
          </div>
          <p className="text-[11px] text-white/75">
            Created {formatDate(v.createdAt)} · Last updated {formatDate(v.updatedAt)} · Record ID{" "}
            <span className="font-mono text-white/90">{v.id}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/vehicles/${v.id}/edit`}
            className="inline-flex h-9 items-center rounded-full bg-[#B9F12F] px-4 text-xs font-bold text-[#0B3048] shadow-xs hover:opacity-95"
          >
            Edit Vehicle
          </Link>
          <VehicleArchiveButton vehicleId={v.id} archived={v.archived} rego={v.rego} />
        </div>
      </header>

      <VehicleGalleryLightbox photos={photos} alt={`${v.make} ${v.model}`} />

      <section className="rounded-3xl border border-[#0B3048]/12 bg-white p-5 shadow-xs sm:p-6">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#0E5468]">
          SPECIFICATIONS, RATES &amp; COMPLIANCE
        </p>
        <dl className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(([k, val]) => (
            <div key={k} className="rounded-2xl border border-[#0B3048]/10 bg-[#FAFBFD] px-3.5 py-2.5">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-[#0B3048]/55">{k}</dt>
              <dd className="mt-0.5 font-semibold text-[#0B3048] tabular-nums">{val}</dd>
            </div>
          ))}
        </dl>
      </section>

      {v.description && (
        <section className="rounded-3xl border border-[#0B3048]/12 bg-white p-5 shadow-xs sm:p-6">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#0E5468]">
            DESCRIPTION
          </p>
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#0B3048]/85 sm:text-sm">
            {v.description}
          </p>
        </section>
      )}
    </div>
  );
}
