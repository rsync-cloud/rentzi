import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { formatNZD, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { VehicleArchiveButton } from "@/components/admin/vehicle-archive-button";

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
    ["Location", v.location.name],
    ["Status", v.status],
    ["Daily", formatNZD(v.dailyRate)],
    ["Weekend", v.weekendRate ? formatNZD(v.weekendRate) : "-"],
    ["Weekly", v.weeklyRate ? formatNZD(v.weeklyRate) : "-"],
    ["Monthly", v.monthlyRate ? formatNZD(v.monthlyRate) : "-"],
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
    <div className="space-y-6">
      <Link
        href="/admin/vehicles"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone transition-colors hover:text-ink"
      >
        &larr; Back to vehicles
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="space-y-2">
          <p className="eyebrow text-rust">FLEET RECORD</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            {v.make} {v.model} <span className="text-stone">{v.year}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone">
            <span className="price-mono font-semibold text-ink">{v.rego}</span>
            <span>&middot;</span>
            <span>{v.category.name}</span>
            <span>&middot;</span>
            <span>{v.location.name}</span>
            <Badge
              variant={
                v.status === "Available"
                  ? "success"
                  : v.status === "Maintenance"
                    ? "warning"
                    : "default"
              }
            >
              {v.status}
            </Badge>
            {v.archived && <Badge variant="warning">Archived</Badge>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <VehicleArchiveButton
            vehicleId={v.id}
            archived={v.archived}
            rego={v.rego}
          />
          <Link
            href={`/admin/vehicles/${v.id}/edit`}
            className="rounded-full bg-rust px-5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
          >
            Edit vehicle
          </Link>
          <Link
            href={`/fleet/${v.category.slug}/${v.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-white"
          >
            View public &rarr;
          </Link>
        </div>
      </header>

      {v.photos.length > 0 && (
        <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
          <p className="eyebrow mb-3 text-stone">GALLERY</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {v.photos.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={src}
                src={src}
                alt={`${v.make} ${v.model}`}
                className="aspect-square w-full rounded-2xl border border-fog object-cover"
              />
            ))}
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow mb-3.5 text-stone">SPECIFICATIONS, RATES &amp; COMPLIANCE</p>
        <dl className="grid gap-2.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(([k, val]) => (
            <div
              key={k}
              className="rounded-2xl border border-fog/70 bg-bone/40 px-3.5 py-2.5"
            >
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone">
                {k}
              </dt>
              <dd className="mt-0.5 font-medium text-ink">{val}</dd>
            </div>
          ))}
        </dl>
      </section>

      {v.description && (
        <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
          <p className="eyebrow mb-2 text-stone">DESCRIPTION</p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{v.description}</p>
        </section>
      )}
    </div>
  );
}
