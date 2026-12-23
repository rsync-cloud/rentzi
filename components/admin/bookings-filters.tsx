"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";

const STATUS_OPTIONS: readonly DropdownOption[] = [
  { value: "", label: "All statuses" },
  { value: "Draft", label: "Draft" },
  { value: "Reserved", label: "Reserved" },
  { value: "Confirmed", label: "Confirmed" },
  { value: "Hired", label: "Hired" },
  { value: "Overdue", label: "Overdue" },
  { value: "Returned", label: "Returned" },
  { value: "Closed", label: "Closed" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "refund_pending", label: "Refund Pending" },
];

const SORT_OPTIONS: readonly DropdownOption[] = [
  { value: "createdAt:desc", label: "Newest created first" },
  { value: "createdAt:asc", label: "Oldest created first" },
  { value: "pickup:asc", label: "Pickup: Soonest first" },
  { value: "pickup:desc", label: "Pickup: Latest first" },
  { value: "return:asc", label: "Return: Soonest first" },
  { value: "return:desc", label: "Return: Latest first" },
  { value: "reference:asc", label: "Reference A–Z" },
  { value: "reference:desc", label: "Reference Z–A" },
  { value: "customer:asc", label: "Customer A–Z" },
  { value: "customer:desc", label: "Customer Z–A" },
  { value: "total:desc", label: "Total: High to low" },
  { value: "total:asc", label: "Total: Low to high" },
];

export function BookingsFilters({
  locations,
}: {
  locations: { id: string; name: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [location, setLocation] = useState(params.get("location") ?? "");
  const [fromDate, setFromDate] = useState(params.get("from") ?? "");
  const [toDate, setToDate] = useState(params.get("to") ?? "");

  const currentSortCol = params.get("sort") ?? "createdAt";
  const currentSortDir = params.get("dir") === "asc" ? "asc" : "desc";
  const combinedSort = `${currentSortCol}:${currentSortDir}`;
  const sortValue = SORT_OPTIONS.some((o) => o.value === combinedSort)
    ? combinedSort
    : "createdAt:desc";

  // Keep local filter state synced if URL searchParams change (e.g. via SortableTh or Reset)
  useEffect(() => {
    setQ(params.get("q") ?? "");
    setStatus(params.get("status") ?? "");
    setLocation(params.get("location") ?? "");
    setFromDate(params.get("from") ?? "");
    setToDate(params.get("to") ?? "");
  }, [params]);

  function applyParams(updates: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v.trim()) next.set(k, v.trim());
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `/admin/bookings?${qs}` : "/admin/bookings");
  }

  // Debounced search query sync
  useEffect(() => {
    const currentUrlQ = params.get("q") ?? "";
    if (q.trim() === currentUrlQ) return;
    const id = setTimeout(() => {
      applyParams({ q });
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const locationOptions: DropdownOption[] = [
    { value: "", label: "All locations" },
    ...locations.map((l) => ({ value: l.name, label: l.name })),
  ];

  const hasActiveFilters = Boolean(
    q.trim() || status || location || fromDate || toDate,
  );
  const isInvertedRange = Boolean(fromDate && toDate && fromDate > toDate);

  return (
    <div className="space-y-4 overflow-visible rounded-3xl border border-fog bg-white p-4 shadow-xs sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 sm:col-span-2 lg:col-span-1">
          <label
            htmlFor="bookings-search"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Search
          </label>
          <input
            id="bookings-search"
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ref, customer, email, phone, rego"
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

        <div className="min-w-0 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Sort by
          </label>
          <CustomDropdown
            ariaLabel="Sort bookings"
            value={sortValue}
            options={SORT_OPTIONS}
            placeholder="Sort by"
            onChange={(val) => {
              const [col, dir] = val.split(":");
              applyParams({ sort: col ?? "createdAt", dir: dir ?? "desc" });
            }}
          />
        </div>
      </div>

      <div className="grid gap-3 border-t border-fog/70 pt-3.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="min-w-0 overflow-visible">
          <label
            htmlFor="bookings-from"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Pickup from
          </label>
          <div className="min-w-0 [&_>_button]:!h-10 [&_>_button]:!min-h-10 [&_>_button]:!py-0 [&_>_button]:!leading-none"><DatePicker
            id="bookings-from"
            ariaLabel="Pickup from date"
            value={fromDate}
            onChange={(nextFrom) => {
              setFromDate(nextFrom);
              const nextTo =
                toDate && nextFrom && toDate < nextFrom ? nextFrom : toDate;
              setToDate(nextTo);
              applyParams({ from: nextFrom, to: nextTo });
            }}
            max={toDate || undefined}
            mode="dob"
            quickMonthYear
            align="left"
          /></div>
        </div>

        <div className="min-w-0 overflow-visible">
          <label
            htmlFor="bookings-to"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Pickup to
          </label>
          <div className="min-w-0 [&_>_button]:!h-10 [&_>_button]:!min-h-10 [&_>_button]:!py-0 [&_>_button]:!leading-none"><DatePicker
            id="bookings-to"
            ariaLabel="Pickup to date"
            value={toDate}
            onChange={(nextTo) => {
              setToDate(nextTo);
              applyParams({ to: nextTo });
            }}
            min={fromDate || undefined}
            rangeStartIso={fromDate || undefined}
            mode="dob"
            quickMonthYear
            align="right"
          /></div>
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
            href="/admin/bookings"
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

      {isInvertedRange && (
        <p
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-950"
        >
          Pickup from is after Pickup to — results may be empty until you swap or clear dates.
        </p>
      )}
    </div>
  );
}
