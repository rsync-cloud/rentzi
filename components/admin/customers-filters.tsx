"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

const SORT_OPTIONS: readonly DropdownOption[] = [
  { value: "", label: "Default order" },
  { value: "name:asc", label: "Name (A-Z)" },
  { value: "name:desc", label: "Name (Z-A)" },
  { value: "email:asc", label: "Email (A-Z)" },
  { value: "bookings:desc", label: "Most bookings" },
  { value: "bookings:asc", label: "Fewest bookings" },
  { value: "lifetimeValue:desc", label: "Lifetime value: High to low" },
  { value: "lifetimeValue:asc", label: "Lifetime value: Low to high" },
  { value: "lastBooking:desc", label: "Last booking: Newest" },
  { value: "lastBooking:asc", label: "Last booking: Oldest" },
];

export function CustomersFilters() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  const currentCol = params.get("sort") ?? "";
  const currentDir = params.get("dir") === "desc" ? "desc" : "asc";
  const combined = currentCol ? `${currentCol}:${currentDir}` : "";
  const sortValue = SORT_OPTIONS.some((o) => o.value === combined) ? combined : "";

  useEffect(() => {
    setQ(params.get("q") ?? "");
  }, [params]);

  function applyParams(updates: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v.trim()) next.set(k, v.trim());
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `/admin/customers?${qs}` : "/admin/customers");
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

  const hasFilters = Boolean(q.trim() || sortValue);

  return (
    <div className="rounded-3xl border border-fog bg-white p-4 shadow-xs sm:p-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_240px_auto] sm:items-end">
        <div>
          <label
            htmlFor="customers-search"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Search customers
          </label>
          <input
            id="customers-search"
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone, licence"
            className="min-h-[42px] w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Sort by
          </label>
          <CustomDropdown
            ariaLabel="Sort customers"
            value={sortValue}
            options={SORT_OPTIONS}
            placeholder="Default order"
            onChange={(val) => {
              if (!val) {
                applyParams({ sort: "", dir: "" });
                return;
              }
              const [col, dir] = val.split(":");
              applyParams({ sort: col ?? "", dir: dir ?? "asc" });
            }}
          />
        </div>

        <Link
          href="/admin/customers"
          className={`inline-flex min-h-[42px] items-center justify-center rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
            hasFilters
              ? "border-rust bg-rust/10 text-rust hover:bg-rust hover:text-white"
              : "border-fog bg-bone text-stone hover:border-stone hover:text-ink"
          }`}
        >
          Reset
        </Link>
      </div>
    </div>
  );
}
