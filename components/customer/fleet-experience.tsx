"use client";

import { useEffect, useMemo, useState } from "react";
import type { Vehicle, VehicleCategory, Location } from "@prisma/client";
import { VehicleCard } from "@/components/customer/vehicle-card";
import { FleetEmptyState } from "@/components/customer/fleet-empty-state";

type FleetVehicle = Vehicle & { category: VehicleCategory; location: Location };

type Filters = {
  category: string;
  location: string;
  transmission: string;
  seats: string;
};

type Sort = "price-asc" | "price-desc" | "newest";

function buildUrl(filters: Filters, sort: Sort): string {
  const p = new URLSearchParams();
  if (filters.category) p.set("category", filters.category);
  if (filters.location) p.set("location", filters.location);
  if (filters.transmission) p.set("transmission", filters.transmission);
  if (filters.seats) p.set("seats", filters.seats);
  if (sort !== "price-asc") p.set("sort", sort);
  const qs = p.toString();
  return qs ? `/fleet?${qs}` : "/fleet";
}

export function FleetExperience({
  vehicles,
  categories,
  locations,
  businessInfo,
  locationsWithPhone,
  initialFilters,
  initialSort,
}: {
  vehicles: FleetVehicle[];
  categories: VehicleCategory[];
  locations: { id: string; name: string }[];
  businessInfo: { email: string; phone: string };
  locationsWithPhone: { id: string; name: string; phone: string | null }[];
  initialFilters: Filters;
  initialSort: Sort;
}) {
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [sort, setSort] = useState<Sort>(initialSort);

  // Keep URL in sync as a pure side effect. Because we filter client-side,
  // we do NOT need router.refresh() to work - URL is just for shareability
  // and back/forward. replaceState is synchronous and never dropped.
  useEffect(() => {
    window.history.replaceState(null, "", buildUrl(filters, sort));
  }, [filters, sort]);

  // Sync from URL when user navigates back/forward
  useEffect(() => {
    function onPop() {
      const p = new URLSearchParams(window.location.search);
      setFilters({
        category: p.get("category") ?? "",
        location: p.get("location") ?? "",
        transmission: p.get("transmission") ?? "",
        seats: p.get("seats") ?? "",
      });
      const s = p.get("sort") ?? "price-asc";
      setSort(s === "price-desc" || s === "newest" ? s : "price-asc");
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const activeCategoryName = filters.category
    ? categories.find((c) => c.slug === filters.category)?.name
    : undefined;

  // Client-side filter - instant, no async, no race conditions
  const filtered = useMemo(() => {
    return vehicles.filter((v) => {
      if (filters.category && v.category.slug !== filters.category) return false;
      if (filters.location && v.location.name !== filters.location) return false;
      if (filters.transmission && v.transmission !== filters.transmission) return false;
      if (filters.seats && v.seats < parseInt(filters.seats, 10)) return false;
      return true;
    });
  }, [vehicles, filters]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (sort === "price-desc") arr.sort((a, b) => b.dailyRate - a.dailyRate);
    else if (sort === "newest") {
      arr.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else arr.sort((a, b) => a.dailyRate - b.dailyRate);
    return arr;
  }, [filtered, sort]);

  return (
    <div className="grid gap-10 md:grid-cols-[240px_1fr]">
      <aside className="space-y-6">
        <div>
          <label htmlFor="filter-category" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">Category</label>
          <select id="filter-category" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="filter-location" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">Location</label>
          <select id="filter-location" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" value={filters.location} onChange={(e) => setFilters({ ...filters, location: e.target.value })}>
            <option value="">All locations</option>
            {locations.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="filter-transmission" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">Transmission</label>
          <select id="filter-transmission" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" value={filters.transmission} onChange={(e) => setFilters({ ...filters, transmission: e.target.value })}>
            <option value="">Any</option>
            <option value="Automatic">Automatic</option>
            <option value="Manual">Manual</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-seats" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">Seats</label>
          <select id="filter-seats" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" value={filters.seats} onChange={(e) => setFilters({ ...filters, seats: e.target.value })}>
            <option value="">Any</option>
            <option value="5">5 or more</option>
            <option value="7">7 or more</option>
          </select>
        </div>
        <button onClick={() => setFilters({ category: "", location: "", transmission: "", seats: "" })} className="text-xs font-medium text-rust hover:underline">Clear filters</button>
      </aside>

      <div>
        <div className="mb-6 flex items-center justify-between">
          <p className="text-sm text-stone">
            <span className="price-mono text-ink">{sorted.length}</span>{" "}
            {sorted.length === 1 ? "vehicle" : "vehicles"}
          </p>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="rounded-sm border border-fog bg-bone px-3 py-2 text-xs text-ink"
            aria-label="Sort vehicles"
          >
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="newest">Newest first</option>
          </select>
        </div>

        <h2 className="sr-only">Available vehicles</h2>
        {sorted.length === 0 ? (
          <FleetEmptyState
            businessInfo={businessInfo}
            locations={locationsWithPhone}
            categoryName={activeCategoryName}
            categorySlug={filters.category}
            locationName={filters.location}
            transmission={filters.transmission}
            seats={filters.seats}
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
  );
}
