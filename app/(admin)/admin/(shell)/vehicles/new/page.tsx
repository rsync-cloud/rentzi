export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { VehicleForm } from "@/components/admin/vehicle-form";

export const metadata = { title: "New vehicle · Admin" };

export default async function NewVehiclePage() {
  const auth = await requireWrite();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : auth.reason === "mfa_required" ? "/admin/mfa" : "/");

  const [categories, locations, tiers, extras] = await Promise.all([
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.insuranceTier.findMany({ where: { active: true }, orderBy: { pricePerDay: "asc" } }),
    prisma.extra.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">VEHICLES</p>
        <h1 className="mt-2 text-3xl text-ink">Add vehicle</h1>
        <p className="mt-2 text-sm text-stone">All fields marked required must be filled. Photos can be uploaded before saving.</p>
      </div>
      <VehicleForm categories={categories} locations={locations} tiers={tiers} extras={extras} mode="create" />
    </div>
  );
}
