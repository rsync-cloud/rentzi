import Link from "next/link";
import { FleetExperience } from "@/components/customer/fleet-experience";
import { FleetConciergeCard } from "@/components/customer/fleet-concierge-card";
import { getCategories, getLocations, getVehicles } from "@/lib/data";
import { getBusinessInfoCached } from "@/lib/settings";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Fleet" };

type Search = {
  category?: string;
  location?: string;
  transmission?: string;
  seats?: string;
  sort?: string;
};

export default async function FleetPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const sp = await searchParams;
  const [vehicles, categories, locations, businessInfo, locationsWithPhone] =
    await Promise.all([
      getVehicles(),
      getCategories(),
      getLocations(),
      getBusinessInfoCached(),
      prisma.location.findMany({
        where: { active: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, phone: true },
      }),
    ]);

  const initialFilters = {
    category: sp.category ?? "",
    location: sp.location ?? "",
    transmission: sp.transmission ?? "",
    seats: sp.seats ?? "",
  };

  const rawSort = sp.sort ?? "price-asc";
  const initialSort: "price-asc" | "price-desc" | "newest" =
    rawSort === "price-desc" || rawSort === "newest" ? rawSort : "price-asc";

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <header className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">THE FLEET</p>
          <h1 className="mt-2 text-ink">Every car in our lineup.</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/search"
            className="rounded-xl bg-rust px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
          >
            Check live dates &rarr;
          </Link>
          <Link
            href="/quote"
            className="rounded-xl border border-fog bg-white px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-stone"
          >
            Get an instant quote
          </Link>
        </div>
      </header>

      <FleetExperience
        vehicles={vehicles}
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
