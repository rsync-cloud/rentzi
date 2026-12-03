"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";
import { addNzDays } from "@/lib/admin/nz-range";

export function PickupsFilters({
  tab,
  pickupsCount,
  returnsCount,
  locations,
  selectedLocation,
  selectedDate,
  todayDate,
}: {
  tab: "pickups" | "returns";
  pickupsCount: number;
  returnsCount: number;
  locations: { id: string; name: string }[];
  selectedLocation: string;
  selectedDate: string;
  todayDate: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  useEffect(() => {
    setQ(params.get("q") ?? "");
  }, [params]);

  const locationOptions: DropdownOption[] = [
    { value: "", label: "All locations" },
    ...locations.map((l) => ({ value: l.name, label: l.name })),
  ];

  function buildHref(overrides: {
    tab?: "pickups" | "returns";
    location?: string;
    date?: string;
    q?: string;
  }): string {
    const next = new URLSearchParams(params.toString());
    const nextTab = overrides.tab !== undefined ? overrides.tab : tab;
    const nextLoc = overrides.location !== undefined ? overrides.location : selectedLocation;
    const nextDate = overrides.date !== undefined ? overrides.date : selectedDate;
    const nextQ = overrides.q !== undefined ? overrides.q : q.trim();

    if (nextTab === "returns") next.set("tab", "returns");
    else next.delete("tab");

    if (nextLoc) next.set("location", nextLoc);
    else next.delete("location");

    if (nextDate && nextDate !== todayDate) next.set("date", nextDate);
    else next.delete("date");

    if (nextQ) next.set("q", nextQ);
    else next.delete("q");

    const qs = next.toString();
    return qs ? `/admin/pickups?${qs}` : "/admin/pickups";
  }

  function navigateWith(overrides: {
    tab?: "pickups" | "returns";
    location?: string;
    date?: string;
    q?: string;
  }) {
    router.replace(buildHref(overrides));
  }

  useEffect(() => {
    const currentUrlQ = params.get("q") ?? "";
    if (q.trim() === currentUrlQ) return;
    const id = setTimeout(() => {
      navigateWith({ q: q.trim() });
    }, 280);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const isToday = selectedDate === todayDate;
  const prevDate = addNzDays(selectedDate, -1);
  const nextDate = addNzDays(selectedDate, 1);
  const hasAnyFilter = Boolean(selectedLocation || !isToday || q.trim());

  return (
    <div className="space-y-3 rounded-3xl border border-fog bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-fog bg-bone/70 p-1">
          <Link
            href={buildHref({ tab: "pickups" })}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "pickups"
                ? "bg-rust text-white shadow-2xs"
                : "text-stone hover:text-ink"
            }`}
          >
            Pickups ({pickupsCount})
          </Link>
          <Link
            href={buildHref({ tab: "returns" })}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "returns"
                ? "bg-rust text-white shadow-2xs"
                : "text-stone hover:text-ink"
            }`}
          >
            Drop-offs ({returnsCount})
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={buildHref({ date: prevDate })}
            aria-label="Previous day"
            className="inline-flex min-h-[38px] items-center rounded-full border border-fog bg-bone px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white"
          >
            &larr; Prev day
          </Link>
          <Link
            href={buildHref({ date: todayDate })}
            className={`inline-flex min-h-[38px] items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              isToday
                ? "border-bush bg-bush text-bone"
                : "border-fog bg-bone text-ink hover:border-bush hover:text-bush"
            }`}
          >
            Today
          </Link>
          <Link
            href={buildHref({ date: nextDate })}
            aria-label="Next day"
            className="inline-flex min-h-[38px] items-center rounded-full border border-fog bg-bone px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white"
          >
            Next day &rarr;
          </Link>
        </div>
      </div>

      <div className="grid gap-3 border-t border-fog/70 pt-3 sm:grid-cols-[minmax(220px,1fr)_210px_220px_auto] sm:items-end">
        <div>
          <label
            htmlFor="schedule-search"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Search
          </label>
          <div className="relative">
            <input
              id="schedule-search"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Reference, customer, phone, rego, or vehicle..."
              className="min-h-[42px] w-full rounded-xl border border-fog bg-bone/70 px-3.5 pr-8 py-2 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
            {q && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQ("");
                  navigateWith({ q: "" });
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-stone hover:text-ink"
              >
                &times;
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Schedule date (NZT)
          </label>
          <DatePicker
            ariaLabel="Schedule date"
            value={selectedDate}
            onChange={(val) => navigateWith({ date: val || todayDate })}
            mode="dob"
            align="left"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Location
          </label>
          <CustomDropdown
            ariaLabel="Filter schedule by location"
            value={selectedLocation}
            options={locationOptions}
            placeholder="All locations"
            showLocationPin
            onChange={(val) => navigateWith({ location: val })}
          />
        </div>

        {hasAnyFilter && (
          <Link
            href={tab === "pickups" ? "/admin/pickups" : "/admin/pickups?tab=returns"}
            className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-rust bg-rust/10 px-4 py-2 text-xs font-semibold text-rust transition-colors hover:bg-rust hover:text-white"
          >
            Reset
          </Link>
        )}
      </div>
    </div>
  );
}
