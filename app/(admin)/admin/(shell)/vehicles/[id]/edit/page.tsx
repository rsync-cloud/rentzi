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
    <div className="space-y-6">
      <Link
        href={`/admin/vehicles/${vehicle.id}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone transition-colors hover:text-ink"
      >
        &larr; Back to vehicle detail
      </Link>

      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">FLEET MANAGEMENT</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
          Edit <span className="price-mono">{vehicle.rego}</span>
        </h1>
        <p className="mt-1 text-sm text-stone">
          {vehicle.make} {vehicle.model} ({vehicle.year})
        </p>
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
