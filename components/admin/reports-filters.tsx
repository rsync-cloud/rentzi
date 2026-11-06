"use client";

import { useRouter, useSearchParams } from "next/navigation";

const PRESETS = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "mtd", label: "MTD" },
  { id: "qtd", label: "QTD" },
  { id: "ytd", label: "YTD" },
];

// Reports cannot cover dates beyond "today" in NZ. Reports about the future
// make no sense (zero data, meaningless period-over-period %). This cap is
// client-side only - typing a future date directly in the URL still works
// and the server renders it (that's an explicit override, not an accident).
function nzToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function buildReportsUrl(
  current: URLSearchParams,
  overrides: Record<string, string | null | undefined>,
): string {
  const merged: Record<string, string | null | undefined> = {
    preset: current.get("preset"),
    groupBy: current.get("groupBy"),
    from: current.get("from"),
    to: current.get("to"),
    ...overrides,
  };

  const p = new URLSearchParams();
  if (merged.preset) p.set("preset", merged.preset);
  if (merged.groupBy && merged.groupBy !== "day") p.set("groupBy", merged.groupBy);
  if (!merged.preset) {
    if (merged.from) p.set("from", merged.from);
    if (merged.to) p.set("to", merged.to);
  }

  const qs = p.toString();
  return qs ? `/admin/reports?${qs}` : "/admin/reports";
}

export function ReportsFilters({ fromIso, toIso }: { fromIso: string; toIso: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const groupBy = params.get("groupBy") ?? "day";

  const explicitPreset = params.get("preset");
  const hasManualRange = params.has("from") || params.has("to");
  const activePreset = explicitPreset ?? (hasManualRange ? null : "30d");

  const todayIso = nzToday();
  // From caps at min(To, today). To caps at today. If a stale URL has
  // future dates, the pickers refuse to pick NEW future dates but the
  // current values still display (URL override remains honoured).
  const fromMax = toIso < todayIso ? toIso : todayIso;

  function setPreset(presetId: string) {
    router.replace(
      buildReportsUrl(params, { preset: presetId, from: null, to: null }),
    );
  }

  function setDate(key: "from" | "to", value: string) {
    if (!value) return;
    let newFrom = key === "from" ? value : fromIso;
    let newTo = key === "to" ? value : toIso;

    // Defense-in-depth: clamp both ends to today even if inputs are somehow
    // bypassed (DevTools). Then resolve inverted ranges.
    if (newFrom > todayIso) newFrom = todayIso;
    if (newTo > todayIso) newTo = todayIso;
    if (newFrom > newTo) {
      if (key === "from") newTo = newFrom;
      else newFrom = newTo;
    }

    router.replace(
      buildReportsUrl(params, {
        preset: null,
        from: newFrom,
        to: newTo,
      }),
    );
  }

  function setGroupBy(value: string) {
    router.replace(buildReportsUrl(params, { groupBy: value }));
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-sm border border-fog bg-white p-3">
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => {
          const active = activePreset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`inline-flex items-center justify-center rounded-sm border px-3 py-1.5 text-xs leading-none ${
                active
                  ? "border-rust bg-rust text-white"
                  : "border-fog text-stone hover:border-stone hover:text-ink"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      <label className="text-xs">
        From{" "}
        <input
          type="date"
          value={fromIso}
          max={fromMax}
          onChange={(e) => setDate("from", e.target.value)}
          className="rounded-sm border border-fog bg-bone px-2 py-1 text-xs"
        />
      </label>
      <label className="text-xs">
        To{" "}
        <input
          type="date"
          value={toIso}
          min={fromIso}
          max={todayIso}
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
