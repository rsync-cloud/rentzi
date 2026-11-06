import { FleetExperience } from "@/components/customer/fleet-experience";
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
  const [vehicles, categories, locations, businessInfo, locationsWithPhone] = await Promise.all([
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
      <header className="mb-10">
        <p className="eyebrow">THE FLEET</p>
        <h1 className="mt-3 text-ink">Every car we own.</h1>
        <p className="mt-3 max-w-xl text-stone">
          Ten vehicles across compact, sedan, SUV, ute, van, EV, and luxury.
          All available from Auckland or Hamilton.
        </p>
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

      <section className="mt-16 rounded-sm border border-fog bg-bush p-8 text-bone md:p-12">
        <p className="eyebrow text-bone/80">CAN&apos;T SEE WHAT YOU NEED?</p>
        <h2 className="mt-3 max-w-2xl text-bone">
          People movers, utes, EVs, long-term - we source on request.
        </h2>
        <p className="mt-4 max-w-xl text-bone/70">
          Leave your number and we&rsquo;ll call you back within a few hours.
        </p>
        <a
          href="/inquire"
          className="mt-6 inline-block rounded-sm border border-bone px-5 py-2.5 text-sm font-medium text-bone hover:bg-bone hover:text-bush"
        >
          Make an inquiry
        </a>
      </section>
    </div>
  );
}
