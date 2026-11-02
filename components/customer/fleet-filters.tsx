"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import type { VehicleCategory } from "@prisma/client";

export function FleetFilters({
  categories,
  locations,
}: {
  categories: VehicleCategory[];
  locations: { id: string; name: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  const set = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(params.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      router.replace(`/fleet?${next.toString()}`, { scroll: false });
    },
    [params, router],
  );

  return (
    <aside className="space-y-6">
      <div>
        <label htmlFor="filter-category" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">Category</label>
        <select id="filter-category" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" value={params.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="filter-location" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">Location</label>
        <select id="filter-location" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" value={params.get("location") ?? ""} onChange={(e) => set("location", e.target.value)}>
          <option value="">All locations</option>
          {locations.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="filter-transmission" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">Transmission</label>
        <select id="filter-transmission" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" value={params.get("transmission") ?? ""} onChange={(e) => set("transmission", e.target.value)}>
          <option value="">Any</option>
          <option value="Automatic">Automatic</option>
          <option value="Manual">Manual</option>
        </select>
      </div>
      <div>
        <label htmlFor="filter-seats" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">Seats</label>
        <select id="filter-seats" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" value={params.get("seats") ?? ""} onChange={(e) => set("seats", e.target.value)}>
          <option value="">Any</option>
          <option value="5">5 or more</option>
          <option value="7">7 or more</option>
        </select>
      </div>
      <button onClick={() => router.push("/fleet")} className="text-xs font-medium text-rust hover:underline">Clear filters</button>
    </aside>
  );
}
