"use client";

import { useState } from "react";

type Tab = "overview" | "bookings" | "reviews" | "activity";

export function CustomerDetailTabs({
  overview,
  bookings,
  reviews,
  activity,
  counts,
}: {
  overview: React.ReactNode;
  bookings: React.ReactNode;
  reviews: React.ReactNode;
  activity: React.ReactNode;
  counts: { overview: number; bookings: number; reviews: number; activity: number };
}) {
  const [tab, setTab] = useState<Tab>("overview");

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "overview", label: "Overview", count: counts.overview },
    { id: "bookings", label: "Bookings", count: counts.bookings },
    { id: "reviews", label: "Reviews", count: counts.reviews },
    { id: "activity", label: "Activity", count: counts.activity },
  ];

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-3xl border border-fog bg-white p-2 shadow-xs">
        <nav
          role="tablist"
          aria-label="Customer detail sections"
          className="inline-flex min-w-full gap-1.5 sm:min-w-0"
        >
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-rust text-white shadow-2xs"
                    : "text-stone hover:bg-bone hover:text-ink"
                }`}
              >
                <span>{t.label}</span>
                {t.count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-bone text-ink"
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div role="tabpanel">
        {tab === "overview" && <div>{overview}</div>}
        {tab === "bookings" && <div>{bookings}</div>}
        {tab === "reviews" && <div>{reviews}</div>}
        {tab === "activity" && <div>{activity}</div>}
      </div>
    </div>
  );
}
