import { FleetFilters } from "@/components/customer/fleet-filters";
import { FleetSort } from "@/components/customer/fleet-sort";
import { VehicleCard } from "@/components/customer/vehicle-card";
import { FleetEmptyState } from "@/components/customer/fleet-empty-state";
import { getCategories, getLocations, getVehicles } from "@/lib/data";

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
  const [all, categories, locations] = await Promise.all([
    getVehicles(),
    getCategories(),
    getLocations(),
  ]);

  const filtered = all.filter((v) => {
    if (sp.category && v.category.slug !== sp.category) return false;
    if (sp.location && v.location.name !== sp.location) return false;
    if (sp.transmission && v.transmission !== sp.transmission) return false;
    if (sp.seats && v.seats < parseInt(sp.seats, 10)) return false;
    return true;
  });

  const sort = sp.sort ?? "price-asc";
  const sorted = [...filtered].sort((a, b) => {
    if (sort === "price-desc") return b.dailyRate - a.dailyRate;
    if (sort === "newest") return b.createdAt.getTime() - a.createdAt.getTime();
    return a.dailyRate - b.dailyRate;
  });

  const activeCategoryName = sp.category
    ? categories.find((c) => c.slug === sp.category)?.name
    : undefined;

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

      <div className="grid gap-10 md:grid-cols-[240px_1fr]">
        <FleetFilters categories={categories} locations={locations} />

        <div>
          <div className="mb-6 flex items-center justify-between">
            <p className="text-sm text-stone">
              <span className="price-mono text-ink">{sorted.length}</span>{" "}
              {sorted.length === 1 ? "vehicle" : "vehicles"}
            </p>
            <FleetSort currentSort={sort} />
          </div>

          <h2 className="sr-only">Available vehicles</h2>
          {sorted.length === 0 ? (
            <FleetEmptyState
              categoryName={activeCategoryName}
              categorySlug={sp.category}
              locationName={sp.location}
              transmission={sp.transmission}
              seats={sp.seats}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {sorted.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="mt-16 rounded-sm border border-fog bg-bush p-8 text-bone md:p-12">
        <p className="eyebrow text-bone/80">CAN&rsquo;T SEE WHAT YOU NEED?</p>
        <h2 className="mt-3 max-w-2xl text-bone">
          People movers, utes, EVs, long-term - we source on request.
        </h2>
        <p className="mt-4 max-w-xl text-bone/70">
          Leave your number and we&rsquo;ll call you back within one business hour.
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
