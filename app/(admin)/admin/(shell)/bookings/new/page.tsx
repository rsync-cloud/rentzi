export const dynamic = "force-dynamic";
import { parseStringArray } from "@/lib/json-array";
import { redirect } from "next/navigation";
import { requireWrite } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { QuickBookingForm, type BookingPrefill } from "@/components/admin/quick-booking-form";

export const metadata = { title: "New booking" };

function formatNzDateIso(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export default async function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<{ fromQuote?: string }>;
}) {
  const auth = await requireWrite();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const quoteId = sp.fromQuote?.trim() || "";

  const [categories, vehicles, locations, extras, insuranceTiers, sourceQuote] = await Promise.all([
    prisma.vehicleCategory.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.vehicle.findMany({
      where: { archived: false, status: "Available" },
      include: { category: true },
      orderBy: [{ make: "asc" }, { model: "asc" }, { rego: "asc" }],
    }),
    prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.extra.findMany({
      where: { active: true, name: { notIn: ["After-hours pickup / drop-off", "Additional driver"] } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.insuranceTier.findMany({
      where: { active: true },
      orderBy: { pricePerDay: "desc" },
    }),
    quoteId
      ? prisma.quote.findUnique({ where: { id: quoteId } })
      : Promise.resolve(null),
  ]);

  let initialPrefill: BookingPrefill | undefined;
  if (sourceQuote) {
    const matchedPickup = locations.find(
      (l) => l.name.toLowerCase() === sourceQuote.pickupLocationName.toLowerCase(),
    );
    const matchedReturn = locations.find(
      (l) => l.name.toLowerCase() === sourceQuote.returnLocationName.toLowerCase(),
    );
    const matchedCategory = categories.find(
      (c) => c.slug.toLowerCase() === sourceQuote.categorySlug.toLowerCase(),
    );

    initialPrefill = {
      quoteId: sourceQuote.id,
      quoteReference: sourceQuote.reference,
      categoryId: matchedCategory?.id ?? categories[0]?.id,
      pickupLocationId: matchedPickup?.id ?? locations[0]?.id,
      returnLocationId: matchedReturn?.id ?? locations[0]?.id,
      pickupDate: formatNzDateIso(sourceQuote.pickupDate),
      pickupTime: sourceQuote.pickupTime || "09:00",
      returnDate: formatNzDateIso(sourceQuote.returnDate),
      returnTime: sourceQuote.returnTime || "09:00",
      driverName: sourceQuote.fullName,
      driverEmail: sourceQuote.email,
      driverPhone: sourceQuote.phone,
      notes: `Created from quote ${sourceQuote.reference} (${sourceQuote.categorySlug}, ${sourceQuote.days}d).`,
    };
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">OPERATIONS</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
          New manual booking
        </h1>
        <p className="mt-1 text-sm text-stone">
          Book by vehicle category with live category rates, optional vehicle allocation now or later, cover options, driver records, and payment capture.
        </p>
      </header>

      {categories.length === 0 ? (
        <div className="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm font-medium text-amber-950">
          No vehicle categories configured. Add a category first.
        </div>
      ) : (
        <QuickBookingForm
          categories={categories.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            defaultDailyRate: c.defaultDailyRate,
            oneWayEligible: c.oneWayEligible,
          }))}
          vehicles={vehicles.map((v) => ({
            id: v.id,
            rego: v.rego,
            make: v.make,
            model: v.model,
            categoryId: v.categoryId,
            categoryName: v.category.name,
            categorySlug: v.category.slug,
            locationId: v.locationId,
          }))}
          locations={locations.map((l) => ({ id: l.id, name: l.name }))}
          extras={extras.map((e) => ({
            id: e.id,
            name: e.name,
            description: e.description,
            pricePerDay: e.pricePerDay,
            flatPrice: e.flatPrice,
            applicableCategories: parseStringArray(e.applicableCategories),
          }))}
          insuranceTiers={insuranceTiers.map((t) => ({
            id: t.id,
            name: t.name,
            pricePerDay: t.pricePerDay,
            excess: t.excess,
            bond: t.bond,
            popular: t.popular,
          }))}
          initialPrefill={initialPrefill}
        />
      )}
    </div>
  );
}
