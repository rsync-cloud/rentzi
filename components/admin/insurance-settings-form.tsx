"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveInsuranceTiersAction } from "@/app/(admin)/admin/(shell)/settings/insurance-actions";
import { formatNZD } from "@/lib/format";

export type EditableInsuranceTier = {
  id?: string;
  name: string;
  pricePerDay: number;
  excess: number;
  bond: number;
  inclusions: string[];
  popular: boolean;
  active: boolean;
};

type DraftTier = {
  key: string;
  id?: string;
  name: string;
  priceDollars: string;
  excessDollars: string;
  bondDollars: string;
  inclusionsText: string;
  popular: boolean;
  active: boolean;
};

function toDraft(t: EditableInsuranceTier, idx: number): DraftTier {
  return {
    key: t.id ?? `new-${idx}`,
    id: t.id,
    name: t.name,
    priceDollars: (t.pricePerDay / 100).toFixed(2),
    excessDollars: (t.excess / 100).toFixed(2),
    bondDollars: (t.bond / 100).toFixed(2),
    inclusionsText: t.inclusions.join("\n"),
    popular: t.popular,
    active: t.active,
  };
}

function dollarsToCents(val: string): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function InsuranceSettingsForm({
  initialTiers,
}: {
  initialTiers: EditableInsuranceTier[];
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<DraftTier[]>(() =>
    initialTiers.map((t, i) => toDraft(t, i)),
  );
  const [baselineJson, setBaselineJson] = useState(() => JSON.stringify(initialTiers.map((t, i) => toDraft(t, i))));
  const [insConfirmOpen, setInsConfirmOpen] = useState(false);

  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function updateDraft(key: string, patch: Partial<DraftTier>) {
    setStatus(null);
    setDrafts((prev) =>
      prev.map((d) => {
        if (patch.popular === true) {
          return d.key === key ? { ...d, ...patch, popular: true, active: true } : { ...d, popular: false };
        }
        if (d.key !== key) return d;
        const next = { ...d, ...patch };
        if (patch.active === false) next.popular = false;
        return next;
      }),
    );
  }

  function addTier() {
    setStatus(null);
    setDrafts((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}`,
        name: "Extra Cover",
        priceDollars: "19.00",
        excessDollars: "1000.00",
        bondDollars: "1000.00",
        inclusionsText: "Third party property damage\nReduced excess & bond",
        popular: false,
        active: true,
      },
    ]);
  }

  function removeUnsavedTier(key: string) {
    setDrafts((prev) => prev.filter((d) => d.key !== key));
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);

    const payload = drafts.map((d) => ({
      id: d.id,
      name: d.name.trim(),
      pricePerDay: dollarsToCents(d.priceDollars),
      excess: dollarsToCents(d.excessDollars),
      bond: dollarsToCents(d.bondDollars),
      inclusions: d.inclusionsText
        .split("\n")
        .map((line) => line.replace(/^[•·\-*]\s*/, "").trim())
        .filter(Boolean),
      popular: d.popular,
      active: d.active,
    }));

    startTransition(async () => {
      const res = await saveInsuranceTiersAction(payload);
      if (!res.ok) {
        setStatus({ type: "err", text: res.error });
        return;
      }
      setStatus({
        type: "ok",
        text: "Insurance tiers saved. Updated names, rates, and details are now live across the site.",
      });
      router.refresh();
    });
  }

  const isInsuranceDirty = useMemo(() => JSON.stringify(drafts) !== baselineJson, [drafts, baselineJson]);
  const insuranceChanges = useMemo(() => {
    const before: DraftTier[] = JSON.parse(baselineJson);
    const beforeMap = new Map(before.map((t) => [t.key, t]));
    const out: string[] = [];
    for (const t of drafts) {
      const prev = beforeMap.get(t.key);
      if (!prev) {
        out.push(`Added tier: ${t.name || "Untitled"} (${t.priceDollars}/day)`);
      } else {
        if (prev.name !== t.name) out.push(`Tier name: ${prev.name} → ${t.name}`);
        if (prev.active !== t.active) out.push(`${t.name}: ${prev.active ? "Active" : "Inactive"} → ${t.active ? "Active" : "Inactive"}`);
        if (prev.popular !== t.popular) out.push(`${t.name}: ${t.popular ? "Marked as Popular" : "Removed Popular badge"}`);
        if (prev.priceDollars !== t.priceDollars) out.push(`${t.name} rate: ${prev.priceDollars}/day → ${t.priceDollars}/day`);
        if (prev.excessDollars !== t.excessDollars) out.push(`${t.name} excess: ${prev.excessDollars} → ${t.excessDollars}`);
        if (prev.bondDollars !== t.bondDollars) out.push(`${t.name} bond: ${prev.bondDollars} → ${t.bondDollars}`);
        if (prev.inclusionsText !== t.inclusionsText) out.push(`${t.name}: inclusions updated`);
      }
    }
    return out;
  }, [drafts, baselineJson]);

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!isInsuranceDirty || pending) return; setInsConfirmOpen(true); }} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">Insurance Cover Tiers</h2>
          <p className="mt-1 text-xs leading-relaxed text-stone">
            Edit tier names, daily rates, excess, security bonds, and bulleted inclusions. Changes apply immediately to customer checkout, quotes, and admin bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={addTier}
          className="rounded-xl border border-[#0B3048]/15 bg-white/70 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-[#ECEEF3]"
        >
          + Add cover tier
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {drafts.map((tier, index) => {
          const priceCents = dollarsToCents(tier.priceDollars);
          const excessCents = dollarsToCents(tier.excessDollars);
          const bondCents = dollarsToCents(tier.bondDollars);
          const bullets = tier.inclusionsText
            .split("\n")
            .map((l) => l.replace(/^[•·\-*]\s*/, "").trim())
            .filter(Boolean);

          return (
            <div
              key={tier.key}
              className={`flex flex-col rounded-2xl border p-4 transition-colors ${
                tier.active
                  ? tier.popular
                    ? "border-[#0B3048]/40 bg-[#0B3048]/[0.02]"
                    : "border-[#0B3048]/15 bg-white"
                  : "border-[#0B3048]/10 bg-[#FAFBFD] opacity-75"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B3048]/15/80 pb-3">
                <span className="eyebrow">TIER 0{index + 1}</span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink">
                    <input
                      type="radio"
                      name="popularTier"
                      checked={tier.popular}
                      disabled={!tier.active}
                      onChange={() => updateDraft(tier.key, { popular: true })}
                      className="accent-[#0B3048]"
                    />
                    <span>Most chosen</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={tier.active}
                      onChange={(e) => updateDraft(tier.key, { active: e.target.checked })}
                      className="accent-bush"
                    />
                    <span>Active</span>
                  </label>
                  {!tier.id && (
                    <button
                      type="button"
                      onClick={() => removeUnsavedTier(tier.key)}
                      className="text-xs font-medium text-error hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3.5 space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone">
                    Tier name
                  </label>
                  <input
                    type="text"
                    required
                    value={tier.name}
                    onChange={(e) => updateDraft(tier.key, { name: e.target.value })}
                    placeholder="e.g. Full Cover"
                    className="mt-1 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm font-semibold text-ink focus:border-[#0B3048] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone">
                      Daily (NZD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={tier.priceDollars}
                      onChange={(e) => updateDraft(tier.key, { priceDollars: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#0B3048]/15 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-ink focus:border-[#0B3048] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone">
                      Excess (NZD)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      value={tier.excessDollars}
                      onChange={(e) => updateDraft(tier.key, { excessDollars: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#0B3048]/15 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-ink focus:border-[#0B3048] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone">
                      Bond (NZD)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      value={tier.bondDollars}
                      onChange={(e) => updateDraft(tier.key, { bondDollars: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#0B3048]/15 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-ink focus:border-[#0B3048] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone">
                    Details / Inclusions (one per line)
                  </label>
                  <textarea
                    rows={5}
                    value={tier.inclusionsText}
                    onChange={(e) => updateDraft(tier.key, { inclusionsText: e.target.value })}
                    placeholder={"Zero excess\nNo bond\nWindscreen\nTheft\nFire"}
                    className="mt-1 w-full rounded-xl border border-[#0B3048]/15 bg-white p-2.5 text-xs leading-relaxed text-ink focus:border-[#0B3048] focus:outline-none"
                  />
                </div>
              </div>

              {/* Live Customer Card Preview */}
              <div className="mt-4 rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                  Customer card preview
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-semibold text-ink">
                    {tier.name || "Untitled Tier"}
                  </p>
                  {tier.popular && tier.active && (
                    <span className="eyebrow text-[10px] text-[#0B3048]">MOST CHOSEN</span>
                  )}
                </div>
                <p className="mt-0.5 font-mono text-sm font-semibold text-ink">
                  {formatNZD(priceCents)}
                  <span className="font-sans text-[11px] font-normal text-stone">/day</span>
                </p>
                <p className="mt-1 text-[11px] text-stone">
                  Excess {formatNZD(excessCents)} · Bond {formatNZD(bondCents)}
                </p>
                {bullets.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 text-[11px] text-stone">
                    {bullets.map((b, idx) => (
                      <li key={idx}>· {b}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {status && (
        <p
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            status.type === "ok"
              ? "border-bush/30 bg-bush/10 text-bush"
              : "border-error/30 bg-error/10 text-error"
          }`}
        >
          {status.text}
        </p>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-[#0B3048]/15 pt-4">
        <button
          type="submit"
          disabled={!isInsuranceDirty || pending}
          className="rounded-xl bg-[#B9F12F] px-6 py-2.5 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] hover:bg-[#C7F64B] transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save insurance cover"}
        </button>
      </div>
      {insConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B3048]/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#0B3048]/15 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-[#0B3048]">
              Save Insurance Cover ({insuranceChanges.length})?
            </h3>
            <ul className="max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-[#0B3048]/10 bg-[#FAFBFD] p-3.5 text-xs text-[#0B3048]">
              {insuranceChanges.map((c, idx) => (
                <li key={idx} className="font-medium">• {c}</li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInsConfirmOpen(false)}
                className="inline-flex h-9 items-center rounded-xl border border-[#0B3048]/15 bg-white px-4 text-xs font-bold text-[#0B3048] hover:bg-[#ECEEF3]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setInsConfirmOpen(false);
                  setBaselineJson(JSON.stringify(drafts));
                  void handleSave({ preventDefault() {} } as React.FormEvent<HTMLFormElement>);
                }}
                className="inline-flex h-9 items-center rounded-xl bg-[#B9F12F] px-4 text-xs font-extrabold text-[#0B3048] hover:bg-[#C7F64B]"
              >
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
