"use client";

import { useState } from "react";
import { formatNZD } from "@/lib/format";

type RevenueData = {
  today: number;
  wtd: number;
  mtd: number;
  nextWeek: number;
  nextWeekCount: number;
  nextMonth: number;
  nextMonthCount: number;
  next365Days: number;
  next365DaysCount: number;
};

export function RevenueSection({ revenue }: { revenue: RevenueData }) {
  const [tab, setTab] = useState<"all" | "collected" | "future">("all");

  return (
    <section className="space-y-3 rounded-2xl border border-fog bg-white p-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone">
            REVENUE
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-fog bg-bone p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`rounded-lg px-3 py-1 font-semibold transition-colors ${
              tab === "all"
                ? "bg-bush text-bone"
                : "text-stone hover:text-ink"
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setTab("collected")}
            className={`rounded-lg px-3 py-1 font-semibold transition-colors ${
              tab === "collected"
                ? "bg-bush text-bone"
                : "text-stone hover:text-ink"
            }`}
          >
            Collected
          </button>
          <button
            type="button"
            onClick={() => setTab("future")}
            className={`rounded-lg px-3 py-1 font-semibold transition-colors ${
              tab === "future"
                ? "bg-bush text-bone"
                : "text-stone hover:text-ink"
            }`}
          >
            Future bookings
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {(tab === "all" || tab === "collected") && (
          <div className="grid gap-3 sm:grid-cols-3">
            <RevenueCard label="Today" value={formatNZD(revenue.today)} hint="Collected payments" badge="Collected" />
            <RevenueCard label="Week to date" value={formatNZD(revenue.wtd)} hint="Collected payments" badge="Collected" />
            <RevenueCard label="Month to date" value={formatNZD(revenue.mtd)} hint="Collected payments" badge="Collected" />
          </div>
        )}

        {(tab === "all" || tab === "future") && (
          <div className="grid gap-3 sm:grid-cols-3">
            <RevenueCard
              label="Next week (7 days)"
              value={formatNZD(revenue.nextWeek)}
              hint={`${revenue.nextWeekCount} scheduled booking${revenue.nextWeekCount === 1 ? "" : "s"}`}
              badge="Pipeline"
            />
            <RevenueCard
              label="Next month (30 days)"
              value={formatNZD(revenue.nextMonth)}
              hint={`${revenue.nextMonthCount} scheduled booking${revenue.nextMonthCount === 1 ? "" : "s"}`}
              badge="Pipeline"
            />
            <RevenueCard
              label="Next 365 days"
              value={formatNZD(revenue.next365Days)}
              hint={`${revenue.next365DaysCount} scheduled booking${revenue.next365DaysCount === 1 ? "" : "s"}`}
              badge="Pipeline"
            />
          </div>
        )}
      </div>
    </section>
  );
}

function RevenueCard({
  label,
  value,
  hint,
  badge,
}: {
  label: string;
  value: string;
  hint?: string;
  badge: "Collected" | "Pipeline";
}) {
  return (
    <div className="rounded-xl border border-fog bg-bone/50 p-4 transition-colors hover:border-stone/60 hover:bg-bone/80">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-stone">{label}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            badge === "Collected"
              ? "bg-emerald-100 text-emerald-900"
              : "bg-sky-100 text-sky-900"
          }`}
        >
          {badge}
        </span>
      </div>
      <p className="price-mono mt-2 text-2xl font-semibold text-ink sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-stone">{hint}</p>}
    </div>
  );
}
