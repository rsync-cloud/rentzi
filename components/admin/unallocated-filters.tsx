"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

const STATUS_OPTIONS: readonly DropdownOption[] = [
  { value: "", label: "All statuses" },
  { value: "Reserved", label: "Reserved" },
  { value: "Confirmed", label: "Confirmed" },
];

const AVAILABILITY_OPTIONS: readonly DropdownOption[] = [
  { value: "", label: "All availability" },
  { value: "ready", label: "Has suggested vehicle" },
  { value: "none", label: "No suggested vehicle" },
];

const SORT_OPTIONS: readonly DropdownOption[] = [
  { value: "pickup:asc", label: "Pickup: Soonest first" },
  { value: "pickup:desc", label: "Pickup: Latest first" },
  { value: "return:asc", label: "Return: Soonest first" },
  { value: "return:desc", label: "Return: Latest first" },
  { value: "total:desc", label: "Total: High to low" },
  { value: "total:asc", label: "Total: Low to high" },
  { value: "reference:asc", label: "Reference A–Z" },
  { value: "reference:desc", label: "Reference Z–A" },
  { value: "customer:asc", label: "Customer A–Z" },
  { value: "customer:desc", label: "Customer Z–A" },
];

export function UnallocatedFilters({
  categories,
  locations,
}: {
  categories: string[];
  locations: string[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [location, setLocation] = useState(params.get("location") ?? "");
  const [availability, setAvailability] = useState(params.get("availability") ?? "");

  const currentSortCol = params.get("sort") ?? "pickup";
  const currentSortDir = params.get("dir") === "desc" ? "desc" : "asc";
  const combinedSort = `${currentSortCol}:${currentSortDir}`;
  const sortValue = SORT_OPTIONS.some((o) => o.value === combinedSort)
    ? combinedSort
    : "pickup:asc";

  useEffect(() => {
    setQ(params.get("q") ?? "");
    setStatus(params.get("status") ?? "");
    setCategory(params.get("category") ?? "");
    setLocation(params.get("location") ?? "");
    setAvailability(params.get("availability") ?? "");
  }, [params]);

  function applyParams(updates: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v.trim()) next.set(k, v.trim());
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `/admin/bookings/unallocated?${qs}` : "/admin/bookings/unallocated");
  }

  useEffect(() => {
    const currentUrlQ = params.get("q") ?? "";
    if (q.trim() === currentUrlQ) return;
    const id = setTimeout(() => {
      applyParams({ q });
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const categoryOptions: DropdownOption[] = [
    { value: "", label: "All categories" },
    ...categories.map((name) => ({ value: name, label: name })),
  ];

  const locationOptions: DropdownOption[] = [
    { value: "", label: "All locations" },
    ...locations.map((name) => ({ value: name, label: name })),
  ];

  const hasActiveFilters = Boolean(
    q.trim() || status || category || location || availability,
  );

  return (
    <div className="space-y-3 overflow-visible rounded-3xl border border-fog bg-white p-4 shadow-xs sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="min-w-0 sm:col-span-2 lg:col-span-2">
          <label
            htmlFor="unallocated-search"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Search
          </label>
          <input
            id="unallocated-search"
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ref, customer, email, phone, category, location"
            className="h-10 w-full rounded-xl border border-fog bg-bone/70 px-3.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </div>

        <div className="min-w-0 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Status
          </label>
          <CustomDropdown
            ariaLabel="Filter by booking status"
            value={status}
            options={STATUS_OPTIONS}
            placeholder="All statuses"
            onChange={(val) => {
              setStatus(val);
              applyParams({ status: val });
            }}
          />
        </div>

        <div className="min-w-0 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Category
          </label>
          <CustomDropdown
            ariaLabel="Filter by booked category"
            value={category}
            options={categoryOptions}
            placeholder="All categories"
            onChange={(val) => {
              setCategory(val);
              applyParams({ category: val });
            }}
          />
        </div>

        <div className="min-w-0 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Pickup location
          </label>
          <CustomDropdown
            ariaLabel="Filter by pickup location"
            value={location}
            options={locationOptions}
            placeholder="All locations"
            onChange={(val) => {
              setLocation(val);
              applyParams({ location: val });
            }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 border-t border-fog/70 pt-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-52 min-w-0 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
              Suggested vehicle
            </label>
            <CustomDropdown
              ariaLabel="Filter by suggested vehicle availability"
              value={availability}
              options={AVAILABILITY_OPTIONS}
              placeholder="All availability"
              onChange={(val) => {
                setAvailability(val);
                applyParams({ availability: val });
              }}
            />
          </div>

          <div className="w-56 min-w-0 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
              Sort by
            </label>
            <CustomDropdown
              ariaLabel="Sort unallocated bookings"
              value={sortValue}
              options={SORT_OPTIONS}
              placeholder="Sort by"
              onChange={(val) => {
                const [col, dir] = val.split(":");
                applyParams({ sort: col ?? "pickup", dir: dir ?? "asc" });
              }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {q.trim() !== (params.get("q") ?? "") && (
            <button
              type="button"
              onClick={() => applyParams({ q })}
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-bush px-4 text-xs font-semibold text-bone transition-colors hover:bg-bush/90"
            >
              Search
            </button>
          )}
          <Link
            href="/admin/bookings/unallocated"
            className={`inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full border px-4 text-xs font-semibold transition-colors ${
              hasActiveFilters
                ? "border-rust bg-rust/10 text-rust hover:bg-rust hover:text-white"
                : "border-fog bg-bone text-stone hover:border-stone hover:text-ink"
            }`}
          >
            Reset filters
          </Link>
        </div>
      </div>
    </div>
  );
}
