"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPromoCodeAction, updatePromoCodeAction } from "@/app/(admin)/admin/(shell)/discounts/actions";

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
      const set = new Set(f[key]);
      if (set.has(value)) set.delete(value);
      else set.add(value);
      return { ...f, [key]: Array.from(set) };
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      const payload = {
        ...form,
        value: form.type === "Fixed" ? Math.round(parseFloat(String(form.value)) * 100) : form.value,
        totalLimit: form.totalLimit || undefined,
        perCustomerLimit: form.perCustomerLimit || undefined,
        minDays: form.minDays || undefined,
        minSpend: form.minSpend ? Math.round(parseFloat(String(form.minSpend)) * 100) : undefined,
      };
      const res =
        mode === "create"
          ? await createPromoCodeAction(payload)
          : await updatePromoCodeAction(initial!.id!, payload);
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      router.push("/admin/discounts");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <section className="rounded-sm border border-fog bg-white p-5 space-y-3">
        <p className="eyebrow">BASICS</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">Code *</span>
            <input
              type="text"
              value={form.code}
              onChange={(e) => set("code", e.target.value.toUpperCase())}
              required
              maxLength={30}
              placeholder="e.g. WELCOME10"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">Type *</span>
            <select
              value={form.type}
              onChange={(e) => set("type", e.target.value as "Fixed" | "Percent")}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            >
              <option value="Percent">Percentage</option>
              <option value="Fixed">Fixed NZD</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">
              Value * {form.type === "Percent" ? "(%)" : "(NZD)"}
            </span>
            <input
              type="number"
              min={form.type === "Percent" ? 1 : 0.01}
              max={form.type === "Percent" ? 100 : undefined}
              step={form.type === "Percent" ? 1 : 0.01}
              value={form.value}
              onChange={(e) => set("value", parseFloat(e.target.value) || 0)}
              required
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
          </label>
          <label className="flex items-center gap-2 self-end text-sm">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => set("active", e.target.checked)}
              className="h-4 w-4"
            />
            <span>Active</span>
          </label>
        </div>
      </section>

      <section className="rounded-sm border border-fog bg-white p-5 space-y-3">
        <p className="eyebrow">VALIDITY (OPTIONAL)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">Start date</span>
            <input type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">End date</span>
            <input type="date" value={form.endDate} onChange={(e) => set("endDate", e.target.value)}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </label>
        </div>
      </section>

      <section className="rounded-sm border border-fog bg-white p-5 space-y-3">
        <p className="eyebrow">LIMITS (OPTIONAL)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">Total usage limit</span>
            <input type="number" min={0} value={form.totalLimit} onChange={(e) => set("totalLimit", e.target.value)}
              placeholder="e.g. 100"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">Per-customer limit</span>
            <input type="number" min={0} value={form.perCustomerLimit} onChange={(e) => set("perCustomerLimit", e.target.value)}
              placeholder="e.g. 1"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">Min rental days</span>
            <input type="number" min={0} value={form.minDays} onChange={(e) => set("minDays", e.target.value)}
              placeholder="e.g. 3"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">Min spend (NZD)</span>
            <input type="number" min={0} step={0.01} value={form.minSpend} onChange={(e) => set("minSpend", e.target.value)}
              placeholder="e.g. 200"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </label>
        </div>
      </section>

      <section className="rounded-sm border border-fog bg-white p-5 space-y-3">
        <p className="eyebrow">ELIGIBILITY (OPTIONAL)</p>
        <p className="text-xs text-stone">Leave all unchecked for "any location, any category".</p>
        <div>
          <p className="mb-2 text-xs font-medium text-stone">Locations</p>
          <div className="flex flex-wrap gap-2">
            {locations.map((l) => (
              <label key={l.id} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={form.eligibleLocations.includes(l.name)}
                  onChange={() => toggleInArray("eligibleLocations", l.name)} className="h-4 w-4" />
                {l.name}
              </label>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-stone">Categories</p>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <label key={c.id} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={form.eligibleCategories.includes(c.slug)}
                  onChange={() => toggleInArray("eligibleCategories", c.slug)} className="h-4 w-4" />
                {c.name}
              </label>
            ))}
          </div>
        </div>
      </section>

      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}

      <div className="flex gap-2">
        <button type="submit" disabled={pending || !canSubmit || (mode === "edit" && !dirty)}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40">
          {pending ? "Saving…" : mode === "create" ? "Create promo code" : "Save changes"}
        </button>
        <button type="button" onClick={() => router.push("/admin/discounts")}
          className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
          Cancel
        </button>
      </div>
    </form>
  );
}
