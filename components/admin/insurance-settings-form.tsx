"use client";

import { useState, useTransition } from "react";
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

  return (
    <form onSubmit={handleSave} className="space-y-6">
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
          className="rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-bone"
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
                    ? "border-rust/60 bg-rust/[0.02]"
                    : "border-fog bg-white"
                  : "border-fog/70 bg-bone/50 opacity-75"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fog/80 pb-3">
                <span className="eyebrow">TIER 0{index + 1}</span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink">
                    <input
                      type="radio"
                      name="popularTier"
                      checked={tier.popular}
                      disabled={!tier.active}
                      onChange={() => updateDraft(tier.key, { popular: true })}
                      className="accent-rust"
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
                    className="mt-1 w-full rounded-xl border border-fog bg-white px-3 py-2 text-sm font-semibold text-ink focus:border-rust focus:outline-none"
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
                      className="mt-1 w-full rounded-xl border border-fog bg-white px-2.5 py-2 font-mono text-xs font-semibold text-ink focus:border-rust focus:outline-none"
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
                      className="mt-1 w-full rounded-xl border border-fog bg-white px-2.5 py-2 font-mono text-xs font-semibold text-ink focus:border-rust focus:outline-none"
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
                      className="mt-1 w-full rounded-xl border border-fog bg-white px-2.5 py-2 font-mono text-xs font-semibold text-ink focus:border-rust focus:outline-none"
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
                    className="mt-1 w-full rounded-xl border border-fog bg-white p-2.5 text-xs leading-relaxed text-ink focus:border-rust focus:outline-none"
                  />
                </div>
              </div>

              {/* Live Customer Card Preview */}
              <div className="mt-4 rounded-xl border border-fog/90 bg-bone/60 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                  Customer card preview
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-semibold text-ink">
                    {tier.name || "Untitled Tier"}
                  </p>
                  {tier.popular && tier.active && (
                    <span className="eyebrow text-[10px] text-rust">MOST CHOSEN</span>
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

      <div className="flex items-center justify-end gap-3 border-t border-fog pt-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-rust px-6 py-2.5 text-sm font-semibold text-white shadow-2xs transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save insurance cover"}
        </button>
      </div>
    </form>
  );
}
