"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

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
  activeCount,
  archivedCount,
}: {
  categories: { id: string; name: string; slug: string }[];
  archived: boolean;
  activeCount: number;
  archivedCount: number;
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [q, setQ] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [status, setStatus] = useState(params.get("status") ?? "");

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
    const id = setTimeout(() => applyParams({ q }), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const categoryOptions: DropdownOption[] = [
    { value: "", label: "All categories" },
    ...categories.map((c) => ({ value: c.slug, label: c.name })),
  ];

  const hasActiveFilters = Boolean(q.trim() || category || status);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[#0B3048]/12 bg-white p-4 shadow-[0_10px_30px_-24px_rgba(11,48,72,0.35)] sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] lg:items-end [&>div>div>button]:h-9 [&>div>div>button]:rounded-xl [&>div>div>button]:border-[#0B3048]/15 [&>div>div>button]:bg-[#FAFBFD]">
          <div>
            <label
              htmlFor="vehicles-search"
              className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B3048]/65"
            >
              Search
            </label>
            <input
              id="vehicles-search"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Rego, make, model"
              className="h-9 w-full rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] px-3.5 text-xs text-[#0B3048] transition-colors focus:border-[#0E5468] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B3048]/65">
              Category
            </label>
            <CustomDropdown
              ariaLabel="Filter by category"
              value={category}
              options={categoryOptions}
              placeholder="All categories"
              size="sm"
              onChange={(val) => {
                setCategory(val);
                applyParams({ category: val });
              }}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B3048]/65">
              Status
            </label>
            <CustomDropdown
              ariaLabel="Filter by vehicle status"
              value={status}
              options={STATUS_OPTIONS}
              placeholder="Any status"
              size="sm"
              onChange={(val) => {
                setStatus(val);
                applyParams({ status: val });
              }}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B3048]/65">
              Sort by
            </label>
            <CustomDropdown
              ariaLabel="Sort vehicles"
              value={sortValue}
              options={SORT_OPTIONS}
              placeholder="Sort by"
              size="sm"
              onChange={(val) => {
                const [col, dir] = val.split(":");
                applyParams({ sort: col ?? "updatedAt", dir: dir ?? "desc" });
              }}
            />
          </div>

          <Link
            href={archived ? "/admin/vehicles?archived=1" : "/admin/vehicles"}
            className={`inline-flex h-9 items-center justify-center rounded-full border px-4 text-xs font-semibold transition-colors ${
              hasActiveFilters
                ? "border-[#0E5468] bg-[#0E5468]/10 text-[#0B3048] hover:bg-[#0E5468] hover:text-white"
                : "border-[#0B3048]/12 bg-[#FAFBFD] text-[#0B3048]/60 hover:border-[#0B3048]/30 hover:text-[#0B3048]"
            }`}
          >
            Reset
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0B3048]/12 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <Link
            href="/admin/vehicles"
            className={`inline-flex h-8 items-center rounded-full px-3.5 transition-colors ${
              !archived
                ? "bg-[#0B3048] text-[#B9F12F]"
                : "bg-[#F4F7FA] text-[#0B3048]/75 hover:text-[#0B3048]"
            }`}
          >
            Active ({activeCount})
          </Link>
          <Link
            href="/admin/vehicles?archived=1"
            className={`inline-flex h-8 items-center rounded-full px-3.5 transition-colors ${
              archived
                ? "bg-[#0B3048] text-[#B9F12F]"
                : "bg-[#F4F7FA] text-[#0B3048]/75 hover:text-[#0B3048]"
            }`}
          >
            Archived ({archivedCount})
          </Link>
        </div>
      </div>
    </div>
  );
}
