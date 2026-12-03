"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";

const STATUS_OPTIONS: readonly DropdownOption[] = [
  { value: "", label: "Any status" },
  { value: "Available", label: "Available" },
  { value: "On hire", label: "On hire" },
  { value: "Maintenance", label: "Maintenance" },
  { value: "Retired", label: "Retired" },
];

const SORT_OPTIONS: readonly DropdownOption[] = [
  { value: "updatedAt:desc", label: "Recently updated" },
  { value: "updatedAt:asc", label: "Least recently updated" },
  { value: "rego:asc", label: "Rego A-Z" },
  { value: "rego:desc", label: "Rego Z-A" },
  { value: "vehicle:asc", label: "Make / model A-Z" },
  { value: "vehicle:desc", label: "Make / model Z-A" },
  { value: "category:asc", label: "Category A-Z" },
  { value: "location:asc", label: "Location A-Z" },
  { value: "status:asc", label: "Status A-Z" },
  { value: "daily:desc", label: "Daily rate: High to low" },
  { value: "daily:asc", label: "Daily rate: Low to high" },
];

export function VehiclesFilters({
  categories,
  archived,
}: {
  categories: { id: string; name: string; slug: string }[];
  archived: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [q, setQ] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [updatedFrom, setUpdatedFrom] = useState(params.get("updatedFrom") ?? "");
  const [updatedTo, setUpdatedTo] = useState(params.get("updatedTo") ?? "");

  const currentCol = params.get("sort") ?? "updatedAt";
  const currentDir = params.get("dir") === "asc" ? "asc" : "desc";
  const combinedSort = `${currentCol}:${currentDir}`;
  const sortValue = SORT_OPTIONS.some((o) => o.value === combinedSort)
    ? combinedSort
    : "updatedAt:desc";

  useEffect(() => {
    setQ(params.get("q") ?? "");
    setCategory(params.get("category") ?? "");
    setStatus(params.get("status") ?? "");
    setUpdatedFrom(params.get("updatedFrom") ?? "");
    setUpdatedTo(params.get("updatedTo") ?? "");
  }, [params]);

  function applyParams(updates: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v.trim()) next.set(k, v.trim());
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `/admin/vehicles?${qs}` : "/admin/vehicles");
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
    ...categories.map((c) => ({ value: c.slug, label: c.name })),
  ];

  const hasActiveFilters = Boolean(
    q.trim() || category || status || updatedFrom || updatedTo,
  );

  return (
    <div className="space-y-4 rounded-3xl border border-fog bg-white p-4 shadow-xs sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="vehicles-search"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Search
          </label>
          <input
            id="vehicles-search"
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rego, make, model"
            className="min-h-[42px] w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Category
          </label>
          <CustomDropdown
            ariaLabel="Filter by category"
            value={category}
            options={categoryOptions}
            placeholder="All categories"
            onChange={(val) => {
              setCategory(val);
              applyParams({ category: val });
            }}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Status
          </label>
          <CustomDropdown
            ariaLabel="Filter by vehicle status"
            value={status}
            options={STATUS_OPTIONS}
            placeholder="Any status"
            onChange={(val) => {
              setStatus(val);
              applyParams({ status: val });
            }}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Sort by
          </label>
          <CustomDropdown
            ariaLabel="Sort vehicles"
            value={sortValue}
            options={SORT_OPTIONS}
            placeholder="Sort by"
            onChange={(val) => {
              const [col, dir] = val.split(":");
              applyParams({ sort: col ?? "updatedAt", dir: dir ?? "desc" });
            }}
          />
        </div>
      </div>

      <div className="grid gap-3 border-t border-fog/70 pt-3.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label
            htmlFor="vehicles-updated-from"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Updated from (NZ)
          </label>
          <DatePicker
            id="vehicles-updated-from"
            ariaLabel="Updated from date (NZ)"
            value={updatedFrom}
            onChange={(nextFrom) => {
              setUpdatedFrom(nextFrom);
              const nextTo =
                updatedTo && nextFrom && updatedTo < nextFrom ? nextFrom : updatedTo;
              setUpdatedTo(nextTo);
              applyParams({ updatedFrom: nextFrom, updatedTo: nextTo });
            }}
            max={updatedTo || undefined}
            mode="dob"
            align="left"
          />
        </div>

        <div>
          <label
            htmlFor="vehicles-updated-to"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Updated to (NZ)
          </label>
          <DatePicker
            id="vehicles-updated-to"
            ariaLabel="Updated to date (NZ)"
            value={updatedTo}
            onChange={(nextTo) => {
              setUpdatedTo(nextTo);
              applyParams({ updatedTo: nextTo });
            }}
            min={updatedFrom || undefined}
            rangeStartIso={updatedFrom || undefined}
            mode="dob"
            align="left"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={archived ? "/admin/vehicles" : "/admin/vehicles?archived=1"}
            className={`inline-flex min-h-[42px] items-center justify-center rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
              archived
                ? "border-rust bg-rust/10 text-rust hover:bg-rust hover:text-white"
                : "border-fog bg-bone text-ink hover:border-stone hover:bg-white"
            }`}
          >
            {archived ? "View active fleet" : "View archived"}
          </Link>

          <Link
            href={archived ? "/admin/vehicles?archived=1" : "/admin/vehicles"}
            className={`inline-flex min-h-[42px] items-center justify-center rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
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
