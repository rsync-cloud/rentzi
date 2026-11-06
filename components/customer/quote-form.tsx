"use client";

import { useActionState, useMemo, useState } from "react";
import { submitQuote, type QuoteState } from "@/app/(customer)/quote/actions";
import { formatNZD } from "@/lib/format";

type CategoryOption = { slug: string; name: string; defaultDailyRate: number };
type Tier = { minDays: number; type: "Fixed" | "Percent"; value: number };

function daysBetween(a: string, b: string): number {
  if (!a || !b) return 0;
  const d1 = new Date(a + "T00:00:00Z").getTime();
  const d2 = new Date(b + "T00:00:00Z").getTime();
  return Math.max(0, Math.ceil((d2 - d1) / 86_400_000));
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function QuoteForm({
  categories,
  lengthTiers,
}: {
  categories: CategoryOption[];
  lengthTiers: Tier[];
}) {
  const [state, formAction, pending] = useActionState<QuoteState, FormData>(submitQuote, null);

  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnTime, setReturnTime] = useState("09:00");
  const [pickupLocation, setPickupLocation] = useState("Auckland");
  const [returnLocation, setReturnLocation] = useState("Auckland");
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug ?? "");

  const category = categories.find((c) => c.slug === categorySlug);
  const days = (() => {
    if (!pickupDate || !returnDate) return 0;
    const d1 = new Date(`${pickupDate}T${pickupTime}:00Z`).getTime();
    const d2 = new Date(`${returnDate}T${returnTime}:00Z`).getTime();
    if (d2 <= d1) return 0;
    return Math.max(1, Math.ceil((d2 - d1) / 86_400_000));
  })();

  const estimate = useMemo(() => {
    if (!category || days <= 0) return null;
    const base = category.defaultDailyRate * days;

    // Length discount
    let discountAmount = 0;
    let discountLabel: string | null = null;
    const applicable = [...lengthTiers]
      .filter((t) => days >= t.minDays)
      .sort((a, b) => b.minDays - a.minDays);
    if (applicable.length > 0) {
      const tier = applicable[0];
      discountAmount = tier.type === "Percent"
        ? Math.round((base * tier.value) / 100)
        : Math.min(tier.value, base);
      if (discountAmount > 0) {
        discountLabel = tier.type === "Percent"
          ? `Length discount (${tier.value}% for ${tier.minDays}+ days)`
          : `Length discount ($${(tier.value / 100).toFixed(2)})`;
      }
    }

    const oneWayFee = pickupLocation !== returnLocation ? 7500 : 0;
    const subtotal = base - discountAmount + oneWayFee;
    const gst = Math.round((subtotal * 0.15) / 1.15);

    return { base, discountAmount, discountLabel, oneWayFee, subtotal, gst };
  }, [category, days, lengthTiers, pickupLocation, returnLocation]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="text" name="honeypot" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <div>
        <label className="mb-1 block text-xs font-medium text-stone">Your name <span className="text-rust">*</span></label>
        <input name="fullName" required maxLength={100} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Email <span className="text-rust">*</span></label>
          <input name="email" type="email" required maxLength={255} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Phone <span className="text-rust">*</span></label>
          <input name="phone" type="tel" required maxLength={30} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Pickup location <span className="text-rust">*</span></label>
          <select name="pickupLocation" value={pickupLocation} onChange={(e) => setPickupLocation(e.target.value)} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
            <option value="Auckland">Auckland</option>
            <option value="Hamilton">Hamilton</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Return location <span className="text-rust">*</span></label>
          <select name="returnLocation" value={returnLocation} onChange={(e) => setReturnLocation(e.target.value)} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
            <option value="Auckland">Auckland</option>
            <option value="Hamilton">Hamilton</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Pickup date (NZ) <span className="text-rust">*</span></label>
          <input
            name="pickupDate"
            type="date"
            required
            value={pickupDate}
            min={todayIso()}
            onChange={(e) => {
              setPickupDate(e.target.value);
              if (returnDate && e.target.value && returnDate < e.target.value) {
                setReturnDate("");
              }
            }}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Pickup time (NZ) <span className="text-rust">*</span></label>
          <input name="pickupTime" type="time" required value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Return date (NZ) <span className="text-rust">*</span></label>
          <input
            name="returnDate"
            type="date"
            required
            value={returnDate}
            min={pickupDate || todayIso()}
            onChange={(e) => setReturnDate(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Return time (NZ) <span className="text-rust">*</span></label>
          <input name="returnTime" type="time" required value={returnTime} onChange={(e) => setReturnTime(e.target.value)} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone">Category <span className="text-rust">*</span></label>
        <select name="categorySlug" value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>

      {/* Live estimate */}
      {estimate && (
        <div className="rounded-sm border border-sage/40 bg-sage/5 p-4 text-sm">
          <p className="eyebrow text-rust">ESTIMATE</p>
          <div className="mt-2 space-y-0.5">
            <div className="flex justify-between text-xs text-stone">
              <span>Base rate × {days} day{days === 1 ? "" : "s"}</span>
              <span className="price-mono">{formatNZD(estimate.base)}</span>
            </div>
            {estimate.discountAmount > 0 && estimate.discountLabel && (
              <div className="flex justify-between text-xs text-success">
                <span>{estimate.discountLabel}</span>
                <span className="price-mono">−{formatNZD(estimate.discountAmount)}</span>
              </div>
            )}
            {estimate.oneWayFee > 0 && (
              <div className="flex justify-between text-xs text-stone">
                <span>One-way fee</span>
                <span className="price-mono">{formatNZD(estimate.oneWayFee)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-sage/30 pt-1 mt-1 text-sm">
              <span className="text-ink">Estimated total</span>
              <span className="price-mono text-ink font-medium">{formatNZD(estimate.subtotal)}</span>
            </div>
            <p className="text-[10px] text-stone">GST included · {formatNZD(estimate.gst)}</p>
          </div>
          <p className="mt-2 text-[10px] text-stone">
            Estimate based on category rate. Extras and cover are quoted at booking.
          </p>
        </div>
      )}

      {state?.ok === false && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{state.error}</p>
      )}

      <button type="submit" disabled={pending}
        className="w-full rounded-sm bg-rust px-5 py-3 text-base font-medium text-white hover:bg-rust-dark disabled:opacity-60">
        {pending ? "Generating quote…" : "Email me this quote"}
      </button>

      <p className="text-[11px] leading-relaxed text-stone">
        A PDF quote will be emailed to you. Valid for 7 days. No payment required.
      </p>
    </form>
  );
}
