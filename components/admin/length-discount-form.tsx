"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveLengthDiscountAction } from "@/app/(admin)/admin/(shell)/settings/discount-actions";

type Tier = { minDays: number; type: "Fixed" | "Percent"; value: number };

function formatTier(t: Tier): string {
  return t.type === "Percent" ? `${t.value}%` : `$${(t.value / 100).toFixed(2)}`;
}

export function LengthDiscountForm({
  initial,
}: {
  initial: { active: boolean; tiers: Tier[] };
}) {
  const router = useRouter();
  const [baseline, setBaseline] = useState<{ active: boolean; tiers: Tier[] }>(() =>
    structuredClone(initial),
  );
  const [expanded, setExpanded] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [active, setActive] = useState(baseline.active);
  const [tiers, setTiers] = useState<Tier[]>(() => structuredClone(baseline.tiers));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const changes = useMemo(() => {
    const out: string[] = [];
    if (active !== baseline.active) {
      out.push(`Status: ${baseline.active ? "Enabled" : "Disabled"} → ${active ? "Enabled" : "Disabled"}`);
    }
    const maxLen = Math.max(tiers.length, baseline.tiers.length);
    for (let i = 0; i < maxLen; i++) {
      const before = baseline.tiers[i];
      const after = tiers[i];
      if (!before && after) {
        out.push(`Added tier: ${after.minDays}+ days → ${formatTier(after)} off`);
      } else if (before && !after) {
        out.push(`Removed tier: ${before.minDays}+ days (${formatTier(before)})`);
      } else if (
        before &&
        after &&
        (before.minDays !== after.minDays ||
          before.type !== after.type ||
          before.value !== after.value)
      ) {
        out.push(
          `Tier ${i + 1}: ${before.minDays}+ days (${formatTier(before)}) → ${after.minDays}+ days (${formatTier(after)})`,
        );
      }
    }
    return out;
  }, [active, tiers, baseline]);

  const isDirty = changes.length > 0;
  const activeTiers = tiers.filter((t) => t.value > 0);
  const maxPct = activeTiers.filter((t) => t.type === "Percent").reduce((m, t) => Math.max(m, t.value), 0);
  const maxFixed = activeTiers.filter((t) => t.type === "Fixed").reduce((m, t) => Math.max(m, t.value), 0);
  const badgePill =
    activeTiers.length === 0
      ? null
      : maxPct > 0
        ? `UP TO ${maxPct}% OFF`
        : `UP TO ${(maxFixed / 100).toFixed(2)} OFF`;

  function updateTier(idx: number, patch: Partial<Tier>) {
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  }

  function addTier() {
    const nextMin =
      tiers.length > 0 ? Math.max(...tiers.map((t) => t.minDays)) + 7 : 4;
    setTiers((prev) => [...prev, { minDays: nextMin, type: "Percent", value: 10 }]);
  }

  function removeTier(idx: number) {
    setTiers((prev) => prev.filter((_, i) => i !== idx));
  }

  function handlePreValidateAndConfirm() {
    setError(null);
    setSaved(false);
    for (const t of tiers) {
      if (t.minDays < 1 || t.minDays > 365) {
        setError("Minimum days must be between 1 and 365.");
        return;
      }
      if (t.type === "Percent" && t.value > 100) {
        setError(`Tier ${t.minDays}+ days: percentage cannot exceed 100%.`);
        return;
      }
      if (t.value < 0) {
        setError("Tier discount value cannot be negative.");
        return;
      }
    }
    setConfirmOpen(true);
  }

  function handleConfirmedSave() {
    setConfirmOpen(false);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const res = await saveLengthDiscountAction({ active, tiers });
      if (!res.ok) {
        setError(res.error);
      } else {
        const sorted = [...tiers].sort((a, b) => a.minDays - b.minDays);
        setBaseline({ active, tiers: structuredClone(sorted) });
        setTiers(structuredClone(sorted));
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
        router.refresh();
      }
    });
  }

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition-all ${
        expanded
          ? "border-[#0B3048]/30 bg-white shadow-[0_12px_28px_-12px_rgba(11,48,72,0.18)]"
          : "border-[#0B3048]/15 bg-white shadow-2xs hover:border-[#0B3048]/30"
      }`}
    >
      {/* Collapsible Summary Header */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F7F9FB]"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-extrabold text-[#0B3048]">
              Length Discount
            </span>
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                active
                  ? "bg-[#B9F12F] text-[#0B3048]"
                  : "bg-[#ECEEF3] text-[#0B3048]/60"
              }`}
            >
              {active ? "Enabled" : "Disabled"}
            </span>
            {badgePill && (
              <span className="inline-flex shrink-0 items-center rounded-full bg-[#0B3048] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B9F12F]">
                {badgePill}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-stone">Multi-day rental discount tiers</p>
        </div>

        <svg
          className={`h-4 w-4 shrink-0 text-[#0B3048] transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Expanded Editing Body */}
      {expanded && (
        <div className="space-y-4 border-t border-[#0B3048]/10 bg-[#FAFBFD] p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs text-stone">
              Longer rentals get a discount. The highest qualifying tier applies.
            </p>
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[#0B3048]/15 bg-white px-3 py-1 text-xs font-bold text-[#0B3048]">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-fog accent-[#0B3048]"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div className="space-y-2.5">
            {tiers.map((tier, i) => (
              <div
                key={i}
                className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#0B3048]/10 bg-white p-3 sm:grid-cols-[1fr_1.2fr_1fr_auto] sm:items-end"
              >
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                    Min Days
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={tier.minDays}
                    onChange={(e) =>
                      updateTier(i, { minDays: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="h-10 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                    Discount Type
                  </label>
                  <select
                    value={tier.type}
                    onChange={(e) =>
                      updateTier(i, { type: e.target.value as "Fixed" | "Percent" })
                    }
                    className="h-10 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none"
                  >
                    <option value="Percent">Percent (%)</option>
                    <option value="Fixed">Fixed ($ NZD)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                    Value ({tier.type === "Percent" ? "%" : "NZD"})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={tier.type === "Percent" ? 100 : undefined}
                    step={tier.type === "Percent" ? "1" : "0.01"}
                    value={tier.type === "Fixed" ? tier.value / 100 : tier.value}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      updateTier(i, {
                        value:
                          tier.type === "Fixed"
                            ? Math.round((Number.isFinite(num) ? num : 0) * 100)
                            : Number.isFinite(num)
                              ? num
                              : 0,
                      });
                    }}
                    className="h-10 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeTier(i)}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-bold text-[#0B3048]/70 hover:border-red-300 hover:text-red-600"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addTier}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-dashed border-[#0B3048]/30 bg-white px-4 text-xs font-bold text-[#0B3048] hover:border-[#0B3048] hover:bg-[#ECEEF3]"
          >
            + Add Tier
          </button>

          {error && <p className="text-xs font-semibold text-error">{error}</p>}
          {saved && <p className="text-xs font-semibold text-emerald-700">Saved and live.</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#0B3048]/15 bg-white px-4 text-xs font-bold text-[#0B3048] hover:bg-[#ECEEF3]"
            >
              Collapse
            </button>
            <button
              type="button"
              onClick={handlePreValidateAndConfirm}
              disabled={!isDirty || isPending}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#B9F12F] px-5 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] transition-all hover:bg-[#C7F64B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isPending ? "Saving..." : "Save Discount"}
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B3048]/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#0B3048]/15 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-[#0B3048]">
              Save Length Discount ({changes.length})?
            </h3>
            <ul className="space-y-1.5 rounded-xl border border-[#0B3048]/10 bg-[#FAFBFD] p-3.5 text-xs text-[#0B3048]">
              {changes.map((c, idx) => (
                <li key={idx} className="font-medium">
                  • {c}
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="inline-flex h-9 items-center rounded-xl border border-[#0B3048]/15 bg-white px-4 text-xs font-bold text-[#0B3048] hover:bg-[#ECEEF3]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmedSave}
                className="inline-flex h-9 items-center rounded-xl bg-[#B9F12F] px-4 text-xs font-extrabold text-[#0B3048] hover:bg-[#C7F64B]"
              >
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
