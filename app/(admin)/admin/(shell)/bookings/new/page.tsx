import { redirect } from "next/navigation";
import { requireWrite } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { QuickBookingForm } from "@/components/admin/quick-booking-form";

export const metadata = { title: "New booking" };

export default async function NewBookingPage() {
  const auth = await requireWrite();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/admin");

  const [vehicles, locations, extras, insuranceTiers] = await Promise.all([
    prisma.vehicle.findMany({
      where: { archived: false, status: "Available" },
      include: { category: true },
      orderBy: [{ make: "asc" }, { model: "asc" }, { rego: "asc" }],
    }),
    prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.extra.findMany({
      where: { active: true, name: { notIn: ["After-hours pickup", "Additional driver"] } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.insuranceTier.findMany({
      where: { active: true },
      orderBy: { pricePerDay: "desc" },
    }),
  ]);

  const sortedVehicles = [...vehicles].sort((a, b) => {
    const byMake = a.make.localeCompare(b.make, undefined, { sensitivity: "base" });
    if (byMake !== 0) return byMake;
    const byModel = a.model.localeCompare(b.model, undefined, { sensitivity: "base" });
    if (byModel !== 0) return byModel;
    return a.rego.localeCompare(b.rego, undefined, { sensitivity: "base" });
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <header>
        <p className="eyebrow">OPERATIONS</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">New manual booking</h1>
        <p className="mt-1 text-sm text-stone">
          For phone, email, or walk-in bookings with live rates, cover options, driver records, and payment capture.
        </p>
      </header>

      {sortedVehicles.length === 0 ? (
        <div className="rounded-sm border border-warning/40 bg-warning/5 p-4 text-sm text-warning">
          No available vehicles. Add a vehicle first.
        </div>
      ) : (
        <QuickBookingForm
          vehicles={sortedVehicles.map((v) => ({
            id: v.id,
            rego: v.rego,
            make: v.make,
            model: v.model,
            categoryName: v.category.name,
            categorySlug: v.category.slug,
            dailyRate: v.dailyRate,
            oneWayEligible: v.oneWayEligible,
          }))}
          locations={locations.map((l) => ({ id: l.id, name: l.name }))}
          extras={extras.map((e) => ({
            id: e.id,
            name: e.name,
            description: e.description,
            pricePerDay: e.pricePerDay,
            flatPrice: e.flatPrice,
            applicableCategories: e.applicableCategories,
          }))}
          insuranceTiers={insuranceTiers.map((t) => ({
            id: t.id,
            name: t.name,
            pricePerDay: t.pricePerDay,
            excess: t.excess,
            bond: t.bond,
            popular: t.popular,
          }))}
        />
      )}
    </div>
  );
}
