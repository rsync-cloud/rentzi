"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPromoCodeAction, updatePromoCodeAction } from "@/app/(admin)/admin/(shell)/discounts/actions";
import { CustomDropdown } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";

type Location = { id: string; name: string };
type Category = { id: string; name: string; slug: string };

export type PromoInitial = {
  id?: string;
  code: string;
  type: "Fixed" | "Percent";
  value: number;
  startDate: string;
  endDate: string;
  totalLimit: string;
  perCustomerLimit: string;
  minDays: string;
  minSpend: string;
  eligibleLocations: string[];
  eligibleCategories: string[];
  active: boolean;
};

const EMPTY: PromoInitial = {
  code: "",
  type: "Percent",
  value: 10,
  startDate: "",
  endDate: "",
  totalLimit: "",
  perCustomerLimit: "",
  minDays: "",
  minSpend: "",
  eligibleLocations: [],
  eligibleCategories: [],
  active: true,
};

export function PromoCodeForm({
  initial,
  mode,
  locations,
  categories,
}: {
  initial?: PromoInitial;
  mode: "create" | "edit";
  locations: Location[];
  categories: Category[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<PromoInitial>(initial ?? EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  const dirty = JSON.stringify(form) !== JSON.stringify(initial ?? EMPTY);
  const canSubmit = form.code.trim().length >= 2 && form.value > 0;

  function set<K extends keyof PromoInitial>(k: K, v: PromoInitial[K]) {
    setForm((f) => ({ ...f, [k]: v }));
    setSuccess(false);
  }

  function toggleInArray<K extends "eligibleLocations" | "eligibleCategories">(
    key: K,
    value: string,
  ) {
    setForm((f) => {
      const next = new Set(f[key]);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return { ...f, [key]: Array.from(next) };
    });
    setSuccess(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      const payload = {
        ...form,
        value: form.type === "Fixed" ? Math.round(parseFloat(String(form.value)) * 100) : Math.round(Number(form.value)),
        totalLimit: form.totalLimit || undefined,
        perCustomerLimit: form.perCustomerLimit || undefined,
        minDays: form.minDays || undefined,
        minSpend: form.minSpend ? Math.round(parseFloat(String(form.minSpend)) * 100) : undefined,
      };
      const res =
        mode === "create"
          ? await createPromoCodeAction(payload)
          : await updatePromoCodeAction(initial!.id!, payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccess(true);
      router.push("/admin/discounts");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">BASICS &amp; DISCOUNT VALUE</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">Promo code *</span>
            <input
              type="text"
              value={form.code}
              onChange={(e) => set("code", e.target.value.toUpperCase())}
              required
              maxLength={30}
              placeholder="e.g. WELCOME10"
              className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono font-semibold text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
          </label>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Discount type *</span>
            <CustomDropdown
              ariaLabel="Discount type"
              value={form.type}
              onChange={(val) => set("type", val as "Fixed" | "Percent")}
              options={[
                { value: "Percent", label: "Percentage (%)" },
                { value: "Fixed", label: "Fixed NZD ($)" },
              ]}
            />
          </div>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">
              Discount value * {form.type === "Percent" ? "(%)" : "(NZD $)"}
            </span>
            <input
              type="number"
              min={form.type === "Percent" ? 1 : 0.01}
              max={form.type === "Percent" ? 100 : undefined}
              step={form.type === "Percent" ? 1 : 0.01}
              value={form.value}
              onChange={(e) => set("value", parseFloat(e.target.value) || 0)}
              required
              className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono font-semibold text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
          </label>
          <label className="flex items-center gap-3 self-end rounded-2xl border border-fog bg-bone/50 px-4 py-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => set("active", e.target.checked)}
              className="h-4 w-4 rounded-sm border border-fog accent-rust"
            />
            <span className="font-medium">Active promo code</span>
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">VALIDITY WINDOW &amp; USAGE LIMITS</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Start date</span>
            <DatePicker
              ariaLabel="Promo start date"
              value={form.startDate}
              onChange={(v) => set("startDate", v)}
              placeholder="No start date"
            />
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">End date</span>
            <DatePicker
              ariaLabel="Promo end date"
              value={form.endDate}
              onChange={(v) => set("endDate", v)}
              fallbackViewIso={form.startDate || undefined}
              rangeStartIso={form.startDate || undefined}
              placeholder="No end date"
            />
          </div>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">Total usage limit</span>
            <input
              type="number"
              min={1}
              value={form.totalLimit}
              onChange={(e) => set("totalLimit", e.target.value)}
              placeholder="Unlimited"
              className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">Per-customer limit</span>
            <input
              type="number"
              min={1}
              value={form.perCustomerLimit}
              onChange={(e) => set("perCustomerLimit", e.target.value)}
              placeholder="Unlimited"
              className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">Minimum rental days</span>
            <input
              type="number"
              min={1}
              value={form.minDays}
              onChange={(e) => set("minDays", e.target.value)}
              placeholder="Any duration"
              className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">Minimum spend (NZD $)</span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.minSpend}
              onChange={(e) => set("minSpend", e.target.value)}
              placeholder="No minimum"
              className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
          </label>
        </div>
      </section>

      {(locations.length > 0 || categories.length > 0) && (
        <section className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
          <p className="eyebrow text-rust">ELIGIBILITY (LEAVE EMPTY FOR ALL)</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {locations.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-stone">Branches / Locations</p>
                <div className="space-y-1.5">
                  {locations.map((loc) => {
                    const checked = form.eligibleLocations.includes(loc.id);
                    return (
                      <label
                        key={loc.id}
                        className="flex items-center gap-2.5 rounded-xl border border-fog bg-bone/40 px-3 py-2 text-xs text-ink"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleInArray("eligibleLocations", loc.id)}
                          className="h-3.5 w-3.5 rounded-sm border-fog accent-rust"
                        />
                        <span>{loc.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {categories.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-stone">Vehicle Categories</p>
                <div className="space-y-1.5">
                  {categories.map((cat) => {
                    const checked = form.eligibleCategories.includes(cat.slug);
                    return (
                      <label
                        key={cat.id}
                        className="flex items-center gap-2.5 rounded-xl border border-fog bg-bone/40 px-3 py-2 text-xs text-ink"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleInArray("eligibleCategories", cat.slug)}
                          className="h-3.5 w-3.5 rounded-sm border-fog accent-rust"
                        />
                        <span>{cat.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          Promo code saved.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending || !canSubmit || (mode === "edit" && !dirty)}
          className="rounded-full bg-rust px-6 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving…" : mode === "create" ? "Create promo code" : dirty ? "Save changes" : "No changes"}
        </button>
      </div>
    </form>
  );
}
