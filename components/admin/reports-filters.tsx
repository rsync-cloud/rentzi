"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";

const PRESETS = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "mtd", label: "MTD" },
  { id: "qtd", label: "QTD" },
  { id: "ytd", label: "YTD" },
  { id: "custom", label: "Custom" },
];

const GROUP_BY_OPTIONS: readonly DropdownOption[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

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
  if (merged.preset && merged.preset !== "custom") p.set("preset", merged.preset);
  if (merged.groupBy && merged.groupBy !== "day") p.set("groupBy", merged.groupBy);
  if (merged.preset === "custom" || (!merged.preset && (merged.from || merged.to))) {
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
  const activePreset = explicitPreset ?? (hasManualRange ? "custom" : "30d");
  const showCustomDates = activePreset === "custom";

  const todayIso = nzToday();
  const fromMax = toIso < todayIso ? toIso : todayIso;

  function setPreset(presetId: string) {
    if (presetId === "custom") {
      router.replace(
        buildReportsUrl(params, { preset: "custom", from: fromIso, to: toIso }),
      );
      return;
    }
    router.replace(
      buildReportsUrl(params, { preset: presetId, from: null, to: null }),
    );
  }

  function setDate(key: "from" | "to", value: string) {
    if (!value) return;
    let newFrom = key === "from" ? value : fromIso;
    let newTo = key === "to" ? value : toIso;

    if (newFrom > todayIso) newFrom = todayIso;
    if (newTo > todayIso) newTo = todayIso;
    if (newFrom > newTo) {
      if (key === "from") newTo = newFrom;
      else newFrom = newTo;
    }

    router.replace(
      buildReportsUrl(params, {
        preset: "custom",
        from: newFrom,
        to: newTo,
      }),
    );
  }

  function setGroupBy(value: string) {
    router.replace(buildReportsUrl(params, { groupBy: value }));
  }

  return (
    <div className="rounded-3xl border border-fog bg-white p-4 shadow-xs sm:px-5 sm:py-4">
      <div className="flex flex-wrap items-center justify-between gap-3 xl:flex-nowrap">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex shrink-0 flex-wrap items-center gap-1 rounded-full border border-fog bg-bone/70 p-1">
            {PRESETS.map((p) => {
              const active = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset(p.id)}
                  className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold leading-none transition-colors ${
                    active
                      ? "bg-rust text-white shadow-2xs"
                      : "text-stone hover:bg-white hover:text-ink"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {showCustomDates && (
            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              <div className="inline-flex shrink-0 items-center gap-1.5 text-xs">
                <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-stone">
                  From
                </span>
                <div className="w-[146px]">
                  <DatePicker
                    ariaLabel="Report from date"
                    value={fromIso}
                    max={fromMax}
                    onChange={(v) => setDate("from", v)}
                    placeholder="From date"
                  />
                </div>
              </div>

              <div className="inline-flex shrink-0 items-center gap-1.5 text-xs">
                <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-stone">
                  To
                </span>
                <div className="w-[146px]">
                  <DatePicker
                    ariaLabel="Report to date"
                    value={toIso}
                    min={fromIso}
                    max={todayIso}
                    fallbackViewIso={fromIso}
                    rangeStartIso={fromIso}
                    onChange={(v) => setDate("to", v)}
                    placeholder="To date"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="w-[125px] shrink-0">
          <CustomDropdown
            ariaLabel="Group report by"
            value={groupBy}
            options={GROUP_BY_OPTIONS}
            onChange={setGroupBy}
          />
        </div>
      </div>
    </div>
  );
}
