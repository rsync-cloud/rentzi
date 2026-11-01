"use client";

import { useState } from "react";

type Tab = "discounts" | "hours" | "operational" | "businessInfo" | "policy" | "sms";

export function SettingsTabs({
  discounts,
  businessHours,
  operational,
  businessInfo,
  policy,
  sms,
  summary,
}: {
  discounts: React.ReactNode;
  businessHours: React.ReactNode;
  operational: React.ReactNode;
  businessInfo: React.ReactNode;
  policy: React.ReactNode;
  sms: React.ReactNode;
  summary: {
    discounts: string;
    businessHours: string;
    operational: string;
    businessInfo: string;
    policy: string;
    sms: string;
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
  ];

  return (
    <div>
      <div
        role="tablist"
        aria-label="Settings sections"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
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
        {tab === "businessInfo" && <div>{businessInfo}</div>}
        {tab === "policy" && <div>{policy}</div>}
        {tab === "sms" && <div>{sms}</div>}
      </div>
    </div>
  );
}
