"use client";

import { useState } from "react";

type Tab =
  | "discounts"
  | "hours"
  | "operational"
  | "businessInfo"
  | "policy"
  | "sms"
  | "heroshot"
  | "insurance";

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
    { id: "insurance", label: "Insurance Cover", summary: summary.insurance },
    { id: "operational", label: "Operational", summary: summary.operational },
    { id: "heroshot", label: "Featured", summary: summary.heroshot },
    { id: "policy", label: "Policies", summary: summary.policy },
    { id: "hours", label: "Business hours", summary: summary.businessHours },
    { id: "businessInfo", label: "Business info", summary: summary.businessInfo },
    { id: "sms", label: "SMS", summary: summary.sms },
  ];

  return (
    <div className="space-y-6">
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
              className={`group rounded-2xl border p-4 text-left transition-all duration-150 ${
                isActive
                  ? "border-[#0B3048] bg-gradient-to-br from-[#0B3048] to-[#0E5468] text-white shadow-[0_12px_28px_-12px_rgba(11,48,72,0.45)]"
                  : "border-[#0B3048]/15 bg-white text-[#0B3048] hover:border-[#0B3048]/35 hover:bg-[#FAFBFD]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`text-sm font-extrabold tracking-tight ${
                    isActive ? "text-white" : "text-[#0B3048]"
                  }`}
                >
                  {t.label}
                </p>
                {isActive && (
                  <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[#B9F12F]" />
                )}
              </div>
              <p
                className={`mt-1.5 line-clamp-2 text-xs leading-snug ${
                  isActive ? "text-white/75" : "text-stone"
                }`}
              >
                {t.summary}
              </p>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        className="rounded-2xl border border-[#0B3048]/15 bg-white p-5 shadow-[0_10px_30px_-18px_rgba(11,48,72,0.2)] sm:p-6 lg:p-7"
      >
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
