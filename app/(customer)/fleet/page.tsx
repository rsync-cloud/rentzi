export const dynamic = "force-dynamic";
import Link from "next/link";
import { FleetExperience } from "@/components/customer/fleet-experience";
import { FleetConciergeCard } from "@/components/customer/fleet-concierge-card";
import { SearchWidget } from "@/components/customer/search-widget";
import { getCatalogCategories, getLocations } from "@/lib/data";
import {
  getBusinessInfoCached,
  getMaxBookingWindowDays,
  getSearchTimeRange,
} from "@/lib/settings";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Fleet" };

type Search = {
  type?: string;
  location?: string;
  transmission?: string;
  fuel?: string;
  seats?: string;
  sort?: string;
};

export default async function FleetPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const sp = await searchParams;
  const [
    categories,
    locations,
    businessInfo,
    locationsWithPhone,
    timeRange,
    maxBookingWindowDays,
  ] = await Promise.all([
    getCatalogCategories(),
    getLocations(),
    getBusinessInfoCached(),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true },
    }),
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
  ]);

  const initialFilters = {
    vehicleType: sp.type ?? "",
    location: sp.location ?? "",
    transmission: sp.transmission ?? "",
    fuelType: sp.fuel ?? "",
    seats: sp.seats ?? "",
  };

  const rawSort = sp.sort ?? "recommended";
  const initialSort: "recommended" | "price-asc" | "price-desc" =
    rawSort === "price-asc" || rawSort === "price-desc" ? rawSort : "recommended";

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">OUR FLEET</p>
          <h1 className="mt-2 font-bold text-ink">Choose Your Ride.</h1>
          <p className="mt-2 max-w-2xl text-sm text-stone">
            Select from our diverse, well-maintained fleet for a smooth journey. The right car for every trip!
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/quote"
            className="rounded-xl border border-fog bg-white px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-stone"
          >
            Get an instant quote
          </Link>
        </div>
      </header>

      <section className="mb-10">
        <SearchWidget
          elevated
          timeRange={timeRange}
          maxBookingWindowDays={maxBookingWindowDays}
        />
      </section>

      <FleetExperience
        categories={categories}
        locations={locations.map((l) => ({ id: l.id, name: l.name }))}
        businessInfo={{ email: businessInfo.email, phone: businessInfo.phone }}
        locationsWithPhone={locationsWithPhone}
        initialFilters={initialFilters}
        initialSort={initialSort}
      />

      <FleetConciergeCard />
    </div>
  );
}
