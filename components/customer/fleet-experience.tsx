"use client";
import { getCategoryTagBadge, formatCategoryNameAllCaps } from "@/lib/category-tags";
import { SpecBadges } from "@/components/customer/spec-badges";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { formatNZD } from "@/lib/format";
import { FleetEmptyState } from "@/components/customer/fleet-empty-state";
import { CustomDropdown } from "@/components/customer/custom-dropdown";

export type CatalogCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  vehicleType: string;
  seats: number;
  transmission: string;
  fuelType: string;
  fuelAverage?: string | null;
  fiveStarSafety?: boolean;
  defaultDailyRate: number;
  oneWayEligible: boolean;
  sortOrder: number;
  samplePhoto: string | null;
  branchNames: string[];
  fleetCount: number;
};

type Filters = {
  vehicleType: string;
  location: string;
  transmission: string;
  fuelType: string;
  seats: string;
};

type Sort = "recommended" | "price-asc" | "price-desc";

function buildUrl(filters: Filters, sort: Sort): string {
  const p = new URLSearchParams();
  if (filters.vehicleType) p.set("type", filters.vehicleType);
  if (filters.location) p.set("location", filters.location);
  if (filters.transmission) p.set("transmission", filters.transmission);
  if (filters.fuelType) p.set("fuel", filters.fuelType);
  if (filters.seats) p.set("seats", filters.seats);
  if (sort !== "recommended") p.set("sort", sort);
  const qs = p.toString();
  return qs ? `/fleet?${qs}` : "/fleet";
}


function renderCategoryTagPills(
  badges: Array<{ id?: string; key?: string; label: string; bgColor?: string | null; textColor?: string | null; badgeClass?: string | null }>,
  className = ""
) {
  if (!badges.length) return null;
  return (
    <div className={`flex flex-col items-start gap-1.5 ${className}`}>
      {badges.map((badge, idx) => {
        const hasCustomColors = Boolean(badge.bgColor && badge.textColor);
        return (
          <span
            key={(badge as { id?: string; key?: string }).id ?? (badge as { key?: string }).key ?? `${badge.label}-${idx}`}
            style={hasCustomColors ? { backgroundColor: badge.bgColor!, color: badge.textColor! } : undefined}
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-2xs ${hasCustomColors ? "" : (badge.badgeClass ?? "")}`}
          >
            {badge.label}
          </span>
        );
      })}
    </div>
  );
}


export function FleetExperience({
  categories,
  locations,
  businessInfo,
  locationsWithPhone,
  initialFilters,
  initialSort,
}: {
  categories: CatalogCategory[];
  locations: { id: string; name: string }[];
  businessInfo: { email: string; phone: string };
  locationsWithPhone: { id: string; name: string; phone: string | null }[];
  initialFilters: Filters;
  initialSort: Sort;
}) {
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [sort, setSort] = useState<Sort>(initialSort);

  useEffect(() => {
    window.history.replaceState(null, "", buildUrl(filters, sort));
  }, [filters, sort]);

  useEffect(() => {
    function onPop() {
      const p = new URLSearchParams(window.location.search);
      setFilters({
        vehicleType: p.get("type") ?? "",
        location: p.get("location") ?? "",
        transmission: p.get("transmission") ?? "",
        fuelType: p.get("fuel") ?? "",
        seats: p.get("seats") ?? "",
      });
      const s = p.get("sort") ?? "recommended";
      setSort(s === "price-asc" || s === "price-desc" ? s : "recommended");
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const vehicleTypes = useMemo(
    () => Array.from(new Set(categories.map((c) => c.vehicleType))),
    [categories],
  );

  const activeFilterCount = [
    filters.vehicleType,
    filters.location,
    filters.transmission,
    filters.fuelType,
    filters.seats,
  ].filter(Boolean).length;

  const filtered = useMemo(() => {
    return categories.filter((c) => {
      if (filters.vehicleType && c.vehicleType !== filters.vehicleType) return false;
      // Active categories can be booked across active branches even when 0 local cars are assigned yet
      if (filters.transmission && c.transmission !== filters.transmission) return false;
      if (filters.fuelType && c.fuelType !== filters.fuelType) return false;
      if (filters.seats && c.seats < parseInt(filters.seats, 10)) return false;
      return true;
    });
  }, [categories, filters]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (sort === "price-asc") arr.sort((a, b) => a.defaultDailyRate - b.defaultDailyRate);
    else if (sort === "price-desc") arr.sort((a, b) => b.defaultDailyRate - a.defaultDailyRate);
    else arr.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    return arr;
  }, [filtered, sort]);

  return (
    <div className="space-y-6">
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter by body type"
      >
        <button
          type="button"
          onClick={() => setFilters((f) => ({ ...f, vehicleType: "" }))}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
            filters.vehicleType === ""
              ? "bg-bush text-bone shadow-2xs"
              : "border border-fog bg-white text-stone hover:border-stone hover:text-ink"
          }`}
        >
          All categories ({categories.length})
        </button>
        {vehicleTypes.map((t) => {
          const isSelected = filters.vehicleType === t;
          const count = categories.filter((c) => c.vehicleType === t).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() =>
                setFilters((f) => ({
                  ...f,
                  vehicleType: f.vehicleType === t ? "" : t,
                }))
              }
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                isSelected
                  ? "bg-rust text-white shadow-2xs"
                  : "border border-fog bg-white text-stone hover:border-stone hover:text-ink"
              }`}
            >
              {t} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid gap-8 md:grid-cols-[250px_1fr]">
        <aside className="h-fit space-y-5 rounded-2xl border border-fog bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-fog pb-3">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink">
              Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  setFilters({
                    vehicleType: "",
                    location: "",
                    transmission: "",
                    fuelType: "",
                    seats: "",
                  })
                }
                className="text-xs font-semibold text-rust hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">
              Body Type
            </span>
            <CustomDropdown
              ariaLabel="Body Type"
              value={filters.vehicleType}
              onChange={(val) => setFilters({ ...filters, vehicleType: val })}
              options={[
                { value: "", label: "All types" },
                ...vehicleTypes.map((t) => ({ value: t, label: t })),
              ]}
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">
              Branch
            </span>
            <CustomDropdown
              ariaLabel="Branch"
              showLocationPin
              value={filters.location}
              onChange={(val) => setFilters({ ...filters, location: val })}
              options={[
                { value: "", label: "All branches" },
                ...locations.map((l) => ({ value: l.name, label: l.name })),
              ]}
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">
              Seats
            </span>
            <CustomDropdown
              ariaLabel="Seats"
              value={filters.seats}
              onChange={(val) => setFilters({ ...filters, seats: val })}
              options={[
                { value: "", label: "Any" },
                { value: "5", label: "5 or more" },
                { value: "7", label: "7 or more" },
                { value: "8", label: "8 or more" },
                { value: "10", label: "10 or more" },
              ]}
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">
              Transmission
            </span>
            <CustomDropdown
              ariaLabel="Transmission"
              value={filters.transmission}
              onChange={(val) => setFilters({ ...filters, transmission: val })}
              options={[
                { value: "", label: "Any" },
                { value: "Automatic", label: "Automatic" },
                { value: "Manual", label: "Manual" },
              ]}
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-stone">
              Fuel Type
            </span>
            <CustomDropdown
              ariaLabel="Fuel Type"
              value={filters.fuelType}
              onChange={(val) => setFilters({ ...filters, fuelType: val })}
              options={[
                { value: "", label: "Any" },
                { value: "Hybrid", label: "Hybrid" },
                { value: "Petrol", label: "Petrol" },
                { value: "Diesel", label: "Diesel" },
                { value: "Electric", label: "Electric" },
              ]}
            />
          </div>
        </aside>

        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone">
              Showing{" "}
              <span className="price-mono font-semibold text-ink">{sorted.length}</span>{" "}
              available {sorted.length === 1 ? "option" : "options"}
            </p>
            <div className="w-56">
              <CustomDropdown
                ariaLabel="Sort options"
                value={sort}
                onChange={(val) => setSort(val as Sort)}
                options={[
                  { value: "recommended", label: "Featured order" },
                  { value: "price-asc", label: "Daily rate: low to high" },
                  { value: "price-desc", label: "Daily rate: high to low" },
                ]}
              />
            </div>
          </div>

          <h2 className="sr-only">Rental vehicle categories</h2>
          {sorted.length === 0 ? (
            <FleetEmptyState
              businessInfo={businessInfo}
              locations={locationsWithPhone}
              categoryName={filters.vehicleType || undefined}
              locationName={filters.location}
              transmission={filters.transmission}
              seats={filters.seats}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {sorted.map((cat) => {
                const bookParams = new URLSearchParams({ categoryId: cat.id });
                if (filters.location) bookParams.set("pickupLocationName", filters.location);
                const bookHref = `/booking/new?${bookParams.toString()}`;

                return (
                  <article
                    key={cat.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-fog bg-white shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-stone/60 hover:shadow-md"
                  >
                    <Link
                      href={`/fleet/${cat.slug}`}
                      className="relative block aspect-[16/10] w-full overflow-hidden border-b border-fog bg-bone"
                    >
                      {cat.samplePhoto ? (
                        <Image
                        unoptimized
                          src={cat.samplePhoto}
                          alt={cat.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover transition-transform duration-300 hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs font-medium text-stone">
                          {cat.vehicleType}
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full neu-pill px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink">{cat.vehicleType}</span>
                      {(() => {
  const rawTags = (cat as { tag?: string | null; tags?: Array<{ id?: string; key?: string; label: string; bgColor?: string | null; textColor?: string | null; badgeClass?: string | null }> }).tags;
  const fallback = getCategoryTagBadge((cat as { tag?: string | null }).tag);
  const badges = rawTags && rawTags.length > 0 ? rawTags : (fallback ? [fallback] : []);
  if (!badges.length) return null;
  return (
    <div className="pointer-events-none absolute right-3 top-3 flex max-w-[85%] flex-col items-end gap-1.5">
      {badges.map((badge, idx) => {
        const hasCustom = Boolean(badge.bgColor && badge.textColor);
        return (
          <span
            key={(badge as { id?: string; key?: string }).id ?? (badge as { key?: string }).key ?? `${badge.label}-${idx}`}
            style={hasCustom ? { backgroundColor: String(badge.bgColor), color: String(badge.textColor) } : undefined}
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-2xs ${hasCustom ? "" : (badge.badgeClass ?? "")}`}
          >
            {badge.label}
          </span>
        );
      })}
    </div>
  );
})()}
                    </Link>

                    <div className="flex flex-1 flex-col px-5 pt-2.5 pb-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/fleet/${cat.slug}`}
                            className="font-display text-lg font-bold text-[#0B3048] dark:text-[#F2F0EA] hover:underline"
                          >
                            {formatCategoryNameAllCaps(cat.name)}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-stone">
                            *Or Similar Vehicle
                          </p>
                        </div>
                      </div>

                      {cat.description && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-stone">
                          {cat.description}
                        </p>
                      )}

                      <SpecBadges
                        seats={cat.seats}
                        transmission={cat.transmission}
                        fuelType={cat.fuelType}
                        fuelAverage={cat.fuelAverage}
                        fiveStarSafety={cat.fiveStarSafety}
                        pillClassName="inline-flex items-center gap-1.5 rounded-md bg-bone px-2.5 py-1 font-medium text-ink"
                      />

                      {cat.branchNames.length > 0 && (
                        <p className="mt-2.5 text-[11px] text-stone">
                          📍 {cat.branchNames.join(" · ")}
                        </p>
                      )}

                      <div className="mt-auto pt-4">
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs text-stone">From</span>
                          <p className="font-display text-lg font-bold text-[#0B3048] dark:text-[#F2F0EA]">
                            {formatNZD(cat.defaultDailyRate)}
                            <span className="text-xs font-normal text-stone">/day</span>
                          </p>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Link
                            href={`/fleet/${cat.slug}`}
                            className="inline-flex h-10 items-center justify-center rounded-lg border border-fog bg-bone px-3 text-center text-xs font-semibold text-ink transition-colors hover:border-stone"
                          >
                            Category info
                          </Link>
                          <Link
                            href={bookHref}
                            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#0B3048] px-5 text-xs font-bold text-[#B9F12F] shadow-xs transition-colors hover:bg-[#072234] dark:bg-[#B9F12F] dark:text-[#0B3048] dark:hover:bg-[#C7F64B]"
                          >
                            Book Now
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
