import Link from "next/link";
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
    <div className="space-y-5">
      <Link
        href="/admin/vehicles"
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#0B3048]/15 bg-white px-3.5 text-xs font-semibold text-[#0B3048] hover:bg-[#F4F7FA]"
      >
        ← Back to vehicles
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-[#0B3048]/12 bg-gradient-to-r from-[#0B3048] to-[#0E5468] p-5 text-white shadow-[0_16px_40px_-24px_rgba(11,48,72,0.45)] sm:p-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B9F12F]">
            <span className="h-2 w-2 rounded-full bg-[#B9F12F]" aria-hidden="true" />
            <span>FLEET MANAGEMENT</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
            New vehicle
          </h1>
          <p className="max-w-2xl text-xs text-white/80 sm:text-sm">
            Register a new fleet vehicle with compliance dates, branch assignment, specifications, and photos.
          </p>
        </div>
      </header>

      <VehicleForm categories={categories} locations={locations} tiers={tiers} extras={extras} mode="create" />
    </div>
  );
}
