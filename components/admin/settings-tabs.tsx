"use client";

import { useState } from "react";

type Tab = "discounts" | "hours" | "operational" | "businessInfo" | "policy" | "sms" | "heroshot" | "insurance";

export function SettingsTabs({
  discounts,
  businessHours,
  operational,
  businessInfo,
  policy,
  sms,
  heroshot,
  insurance,
  summary,
}: {
  discounts: React.ReactNode;
  businessHours: React.ReactNode;
  operational: React.ReactNode;
  businessInfo: React.ReactNode;
  policy: React.ReactNode;
  sms: React.ReactNode;
  heroshot: React.ReactNode;
  insurance: React.ReactNode;
  summary: {
    discounts: string;
    businessHours: string;
    operational: string;
    businessInfo: string;
    policy: string;
    sms: string;
    heroshot: string;
    insurance: string;
  };
}) {
  const [tab, setTab] = useState<Tab>("discounts");

  const tabs: { id: Tab; label: string; summary: string }[] = [
    { id: "discounts", label: "Discounts", summary: summary.discounts },
    { id: "hours", label: "Business hours", summary: summary.businessHours },
    { id: "operational", label: "Operational", summary: summary.operational },
    { id: "businessInfo", label: "Business info", summary: summary.businessInfo },
    { id: "policy", label: "Policies", summary: summary.policy },
    { id: "sms", label: "SMS", summary: summary.sms },
    { id: "heroshot", label: "Featured", summary: summary.heroshot },
    { id: "insurance", label: "Insurance Cover", summary: summary.insurance },
  ];

  return (
    <div>
      <div
        role="tablist"
        aria-label="Settings sections"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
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
              className={`rounded-2xl border p-4 text-left shadow-2xs transition-colors ${
                isActive
                  ? "border-rust bg-rust/5 ring-1 ring-rust/30"
                  : "border-fog bg-white hover:border-stone hover:bg-bone/40"
              }`}
            >
              <p
                className={`text-sm font-semibold ${isActive ? "text-rust" : "text-ink"}`}
              >
                {t.label}
              </p>
              <p className="mt-1 text-xs leading-snug text-stone">{t.summary}</p>
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-2xl border border-fog bg-white p-6 shadow-2xs lg:p-7" role="tabpanel">
        {tab === "discounts" && <div className="space-y-6">{discounts}</div>}
        {tab === "hours" && <div className="space-y-6">{businessHours}</div>}
        {tab === "operational" && <div>{operational}</div>}
        {tab === "businessInfo" && <div>{businessInfo}</div>}
        {tab === "policy" && <div>{policy}</div>}
        {tab === "sms" && <div>{sms}</div>}
        {tab === "heroshot" && <div>{heroshot}</div>}
        {tab === "insurance" && <div>{insurance}</div>}
      </div>
    </div>
  );
}
