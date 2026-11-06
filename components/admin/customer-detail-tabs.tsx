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
    <div>
      <div className="border-b border-fog">
        <nav className="flex gap-6" aria-label="Customer tabs">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 pb-3 text-sm transition-colors ${
                tab === t.id
                  ? "border-rust font-medium text-ink"
                  : "border-transparent text-stone hover:text-ink"
              }`}
            >
              {t.label}
              {t.count > 0 && <span className="ml-1 text-xs text-stone">({t.count})</span>}
            </button>
          ))}
        </nav>
      </div>

      <div className="mt-4" role="tabpanel">
        {tab === "overview" && <div>{overview}</div>}
        {tab === "bookings" && <div>{bookings}</div>}
        {tab === "reviews" && <div>{reviews}</div>}
        {tab === "activity" && <div>{activity}</div>}
      </div>
    </div>
  );
}
