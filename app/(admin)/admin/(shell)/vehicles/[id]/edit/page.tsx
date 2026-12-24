export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { VehicleForm } from "@/components/admin/vehicle-form";

export default async function EditVehiclePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireWrite();
  if (!auth.ok)
    redirect(
      auth.reason === "unauthenticated"
        ? "/admin/login"
        : auth.reason === "mfa_required"
          ? "/admin/mfa"
          : "/",
    );
  const { id } = await params;

  const [vehicle, categories, locations, tiers, extras] = await Promise.all([
    prisma.vehicle.findUnique({ where: { id } }),
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.insuranceTier.findMany({ where: { active: true }, orderBy: { pricePerDay: "asc" } }),
    prisma.extra.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!vehicle) notFound();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/admin/vehicles"
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#0B3048]/15 bg-white px-3.5 text-xs font-semibold text-[#0B3048] hover:bg-[#F4F7FA]"
        >
          ← Back to vehicles
        </Link>
        <Link
          href={`/admin/vehicles/${vehicle.id}`}
          className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/15 bg-white px-3.5 text-xs font-semibold text-[#0B3048] hover:bg-[#F4F7FA]"
        >
          View record
        </Link>
      </div>

      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-[#0B3048]/12 bg-gradient-to-r from-[#0B3048] to-[#0E5468] p-5 text-white shadow-[0_16px_40px_-24px_rgba(11,48,72,0.45)] sm:p-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B9F12F]">
            <span className="h-2 w-2 rounded-full bg-[#B9F12F]" aria-hidden="true" />
            <span>EDIT FLEET RECORD</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
            {vehicle.make} {vehicle.model} <span className="text-white/75">{vehicle.year}</span>
          </h1>
          <p className="text-xs text-white/80">
            Rego <span className="font-mono font-semibold text-white">{vehicle.rego}</span> · Changes are reviewed in a confirmation diff before saving.
          </p>
        </div>
      </header>

      <VehicleForm
        categories={categories}
        locations={locations}
        tiers={tiers}
        extras={extras}
        vehicle={vehicle}
        mode="edit"
      />
    </div>
  );
}
