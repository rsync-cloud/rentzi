"use client";

import { useState } from "react";

type Tab = "discounts" | "hours" | "operational";

export function SettingsTabs({
  discounts,
  businessHours,
  operational,
  summary,
}: {
  discounts: React.ReactNode;
  businessHours: React.ReactNode;
  operational: React.ReactNode;
  summary: {
    discounts: string;
    businessHours: string;
    operational: string;
  };
}) {
  const [tab, setTab] = useState<Tab>("discounts");

  const tabs: { id: Tab; label: string; summary: string }[] = [
    { id: "discounts", label: "Discounts", summary: summary.discounts },
    { id: "hours", label: "Business hours", summary: summary.businessHours },
    { id: "operational", label: "Operational settings", summary: summary.operational },
  ];

  return (
    <div>
      <div
        role="tablist"
        aria-label="Settings sections"
        className="grid gap-3 sm:grid-cols-3"
      >
        {tabs.map((t) => {
          const isActive = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(t.id)}
              className={`rounded-sm border p-4 text-left transition-colors ${
                isActive
                  ? "border-rust bg-bone"
                  : "border-fog bg-white hover:border-stone"
              }`}
            >
              <p
                className={`text-sm font-medium ${isActive ? "text-rust" : "text-ink"}`}
              >
                {t.label}
              </p>
              <p className="mt-1 text-xs leading-snug text-stone">{t.summary}</p>
            </button>
          );
        })}
      </div>

      <div className="mt-8" role="tabpanel">
        {tab === "discounts" && <div className="space-y-6">{discounts}</div>}
        {tab === "hours" && <div className="space-y-6">{businessHours}</div>}
        {tab === "operational" && <div>{operational}</div>}
      </div>
    </div>
  );
}
