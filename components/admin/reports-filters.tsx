"use client";

import { useRouter, useSearchParams } from "next/navigation";

const PRESETS = [
  { label: "7d", days: 7 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
];

export function ReportsFilters({ fromIso, toIso }: { fromIso: string; toIso: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const groupBy = params.get("groupBy") ?? "day";

  function setRange(days: number) {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - (days - 1));
    const next = new URLSearchParams(params.toString());
    next.set("from", from.toISOString().slice(0, 10));
    next.set("to", to.toISOString().slice(0, 10));
    router.replace(`/admin/reports?${next.toString()}`);
  }

  function setDate(key: "from" | "to", value: string) {
    const next = new URLSearchParams(params.toString());
    next.set(key, value);
    router.replace(`/admin/reports?${next.toString()}`);
  }

  function setGroupBy(value: string) {
    const next = new URLSearchParams(params.toString());
    next.set("groupBy", value);
    router.replace(`/admin/reports?${next.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-sm border border-fog bg-white p-3">
      <div className="flex gap-1 text-xs">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setRange(p.days)}
            className="rounded-sm border border-fog px-3 py-1 text-stone hover:border-stone hover:text-ink"
          >
            Last {p.label}
          </button>
        ))}
      </div>
      <label className="text-xs">
        From{" "}
        <input
          type="date"
          value={fromIso}
          onChange={(e) => setDate("from", e.target.value)}
          className="rounded-sm border border-fog bg-bone px-2 py-1 text-xs"
        />
      </label>
      <label className="text-xs">
        To{" "}
        <input
          type="date"
          value={toIso}
          onChange={(e) => setDate("to", e.target.value)}
          className="rounded-sm border border-fog bg-bone px-2 py-1 text-xs"
        />
      </label>
      <label className="text-xs">
        Group by{" "}
        <select
          value={groupBy}
          onChange={(e) => setGroupBy(e.target.value)}
          className="rounded-sm border border-fog bg-bone px-2 py-1 text-xs"
        >
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
        </select>
      </label>
    </div>
  );
}
