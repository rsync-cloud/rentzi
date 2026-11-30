import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { formatNZD, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { VehicleArchiveButton } from "@/components/admin/vehicle-archive-button";

export default async function VehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/vehicles" className="text-xs text-stone hover:text-ink">← Vehicles</Link>
          <h1 className="mt-2 text-3xl text-ink">{v.make} {v.model} <span className="text-stone">{v.year}</span></h1>
          <p className="mt-2 text-sm text-stone">
            {v.rego} · {v.category.name} · {v.location.name}
            {" "}<Badge variant={v.status === "Available" ? "success" : "default"}>{v.status}</Badge>
            {v.archived && <Badge variant="warning" className="ml-2">Archived</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VehicleArchiveButton
            vehicleId={v.id}
            archived={v.archived}
            rego={v.rego}
          />
          <Link href={`/admin/vehicles/${v.id}/edit`} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark">
            Edit
          </Link>
          <Link href={`/fleet/${v.category.slug}/${v.slug}`} target="_blank" className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
            View public ↗
          </Link>
        </div>
      </div>

      {v.photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2 md:grid-cols-5">
          {v.photos.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt={`${v.make} ${v.model}`} className="aspect-square w-full rounded-sm border border-fog object-cover" />
          ))}
        </div>
      )}

      <dl className="grid gap-2 rounded-sm border border-fog bg-white p-6 text-sm sm:grid-cols-2">
        {rows.map(([k, val]) => (
          <div key={k} className="flex justify-between border-b border-fog/60 pb-2">
            <dt className="text-stone">{k}</dt>
            <dd className="font-medium text-ink">{val}</dd>
          </div>
        ))}
      </dl>

      {v.description && (
        <section className="rounded-sm border border-fog bg-white p-6">
          <p className="eyebrow">DESCRIPTION</p>
          <p className="mt-2 text-sm text-ink">{v.description}</p>
        </section>
      )}
    </div>
  );
}
