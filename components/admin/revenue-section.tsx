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
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-stone">
          REVENUE
        </p>
        <div className="inline-flex rounded-sm border border-fog bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`rounded-xs px-2.5 py-1 font-medium transition-colors ${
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
            className={`rounded-xs px-2.5 py-1 font-medium transition-colors ${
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
            className={`rounded-xs px-2.5 py-1 font-medium transition-colors ${
              tab === "future"
                ? "bg-bush text-bone"
                : "text-stone hover:text-ink"
            }`}
          >
            Future bookings
          </button>
        </div>
      </div>

      {(tab === "all" || tab === "collected") && (
        <div className="grid gap-3 sm:grid-cols-3">
          <RevenueCard label="Today" value={formatNZD(revenue.today)} hint="Collected payments" />
          <RevenueCard label="Week to date" value={formatNZD(revenue.wtd)} hint="Collected payments" />
          <RevenueCard label="Month to date" value={formatNZD(revenue.mtd)} hint="Collected payments" />
        </div>
      )}

      {(tab === "all" || tab === "future") && (
        <div className="grid gap-3 sm:grid-cols-3">
          <RevenueCard
            label="Next week (7 days)"
            value={formatNZD(revenue.nextWeek)}
            hint={`${revenue.nextWeekCount} scheduled booking${revenue.nextWeekCount === 1 ? "" : "s"}`}
          />
          <RevenueCard
            label="Next month (30 days)"
            value={formatNZD(revenue.nextMonth)}
            hint={`${revenue.nextMonthCount} scheduled booking${revenue.nextMonthCount === 1 ? "" : "s"}`}
          />
          <RevenueCard
            label="Next 365 days"
            value={formatNZD(revenue.next365Days)}
            hint={`${revenue.next365DaysCount} scheduled booking${revenue.next365DaysCount === 1 ? "" : "s"}`}
          />
        </div>
      )}
    </section>
  );
}

function RevenueCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-sm border border-fog bg-white p-4">
      <p className="text-xs font-medium text-stone">{label}</p>
      <p className="price-mono mt-2 text-3xl font-medium text-ink">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-stone">{hint}</p>}
    </div>
  );
}
