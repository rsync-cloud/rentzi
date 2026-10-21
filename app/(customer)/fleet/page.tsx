import { FleetFilters } from "@/components/customer/fleet-filters";
import { VehicleCard } from "@/components/customer/vehicle-card";
import { getCategories, getLocations, getVehicles } from "@/lib/data";

export const metadata = { title: "Fleet" };

export default async function FleetPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; location?: string; transmission?: string; seats?: string }>;
}) {
  const sp = await searchParams;
  const [all, categories, locations] = await Promise.all([getVehicles(), getCategories(), getLocations()]);
  const filtered = all.filter((v) => {
    if (sp.category && v.category.slug !== sp.category) return false;
    if (sp.location && v.location.name !== sp.location) return false;
    if (sp.transmission && v.transmission !== sp.transmission) return false;
    if (sp.seats && v.seats < parseInt(sp.seats, 10)) return false;
    return true;
  });
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <header className="mb-10">
        <p className="eyebrow">THE FLEET</p>
        <h1 className="mt-3 text-ink">Every car we own.</h1>
        <p className="mt-3 max-w-xl text-stone">Ten vehicles across compact, sedan, SUV, ute, van, EV, and luxury. All available from Auckland or Hamilton.</p>
      </header>
      <div className="grid gap-10 md:grid-cols-[240px_1fr]">
        <FleetFilters categories={categories} locations={locations} />
        <div>
          <div className="mb-6 flex items-center justify-between">
            <p className="text-sm text-stone"><span className="price-mono text-ink">{filtered.length}</span> vehicles</p>
            <select className="rounded-sm border border-fog bg-bone px-3 py-2 text-xs" defaultValue="price-asc">
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </select>
          </div>
          {filtered.length === 0 ? (
            <div className="rounded-sm border border-fog bg-white p-10 text-center">
              <p className="text-ink">No vehicles match those filters.</p>
              <p className="mt-2 text-sm text-stone">Try clearing one or widening your search.</p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((v) => <VehicleCard key={v.id} vehicle={v} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
