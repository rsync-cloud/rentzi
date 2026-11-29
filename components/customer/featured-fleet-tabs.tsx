"use client";

import { useMemo, useState } from "react";
import type { Vehicle, VehicleCategory, Location } from "@prisma/client";
import { VehicleCard } from "@/components/customer/vehicle-card";

type V = Vehicle & { category: VehicleCategory; location: Location };

export function FeaturedFleetTabs({ vehicles }: { vehicles: V[] }) {
  const [activeSlug, setActiveSlug] = useState<string>("all");

  const categories = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; count: number }>();
    for (const v of vehicles) {
      const existing = map.get(v.category.slug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(v.category.slug, {
          slug: v.category.slug,
          name: v.category.name,
          count: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [vehicles]);

  const filtered = useMemo(() => {
    if (activeSlug === "all") return vehicles;
    return vehicles.filter((v) => v.category.slug === activeSlug);
  }, [vehicles, activeSlug]);

  if (vehicles.length === 0) {
    return (
      <div className="mt-10 rounded-2xl border border-fog bg-white p-10 text-center text-sm text-stone">
        Our fleet is currently being updated. Check back shortly or submit an inquiry below.
      </div>
    );
  }

  return (
    <div className="mt-8">
      {categories.length > 1 && (
        <div
          className="mb-8 flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Filter featured vehicles by category"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSlug === "all"}
            onClick={() => setActiveSlug("all")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
              activeSlug === "all"
                ? "bg-ink text-bone shadow-xs"
                : "border border-fog bg-white text-stone hover:border-stone hover:text-ink"
            }`}
          >
            All vehicles ({vehicles.length})
          </button>
          {categories.map((cat) => {
            const selected = activeSlug === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveSlug(cat.slug)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  selected
                    ? "bg-ink text-bone shadow-xs"
                    : "border border-fog bg-white text-stone hover:border-stone hover:text-ink"
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            );
          })}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((v) => (
          <VehicleCard key={v.id} vehicle={v} />
        ))}
      </div>
    </div>
  );
}
