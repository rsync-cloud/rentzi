import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { VehicleForm } from "@/components/admin/vehicle-form";

export default async function EditVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireWrite();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : auth.reason === "mfa_required" ? "/admin/mfa" : "/");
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
      <div>
        <p className="eyebrow">VEHICLES</p>
        <h1 className="mt-2 text-3xl text-ink">Edit {vehicle.rego}</h1>
      </div>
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
