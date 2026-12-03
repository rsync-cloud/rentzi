"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateVehicleExpiries } from "@/app/(admin)/admin/(shell)/maintenance/actions";
import { DatePicker } from "@/components/customer/date-picker";

export function ExpiryUpdateForm({
  vehicleId,
  initial,
  canWrite,
}: {
  vehicleId: string;
  initial: {
    wofExpiry: string;
    regoExpiry: string;
    serviceDueDate: string;
    serviceDueOdometer: string;
    inspectionExpiry: string;
    odometer: string;
  };
  canWrite: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!canWrite) {
    return (
      <div className="space-y-3 rounded-2xl border border-fog bg-bone/50 p-4">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-stone">Odometer</dt>
            <dd className="price-mono font-semibold text-ink">{initial.odometer} km</dd>
          </div>
          <div>
            <dt className="text-xs text-stone">WOF expiry</dt>
            <dd className="font-medium text-ink">{initial.wofExpiry || "&mdash;"}</dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Rego expiry</dt>
            <dd className="font-medium text-ink">{initial.regoExpiry || "&mdash;"}</dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Service due</dt>
            <dd className="font-medium text-ink">{initial.serviceDueDate || "&mdash;"}</dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Service due odometer</dt>
            <dd className="font-medium text-ink">{initial.serviceDueOdometer || "&mdash;"}</dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Inspection expiry</dt>
            <dd className="font-medium text-ink">{initial.inspectionExpiry || "&mdash;"}</dd>
          </div>
        </dl>
        <p className="text-xs text-stone">Read-only access. Ask a manager to update.</p>
      </div>
    );
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    setSuccess(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await updateVehicleExpiries(vehicleId, form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Odometer (km)</span>
          <input
            type="number"
            value={form.odometer}
            onChange={(e) => set("odometer", e.target.value)}
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">WOF expiry</span>
          <DatePicker
            ariaLabel="WOF expiry date"
            value={form.wofExpiry}
            onChange={(v) => set("wofExpiry", v)}
            placeholder="Select WOF expiry"
          />
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">Rego expiry</span>
          <DatePicker
            ariaLabel="Registration expiry date"
            value={form.regoExpiry}
            onChange={(v) => set("regoExpiry", v)}
            placeholder="Select registration expiry"
          />
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">Service due date</span>
          <DatePicker
            ariaLabel="Service due date"
            value={form.serviceDueDate}
            onChange={(v) => set("serviceDueDate", v)}
            placeholder="Select service due date"
          />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Service due odometer</span>
          <input
            type="number"
            value={form.serviceDueOdometer}
            onChange={(e) => set("serviceDueOdometer", e.target.value)}
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">Inspection expiry</span>
          <DatePicker
            ariaLabel="Inspection expiry date"
            value={form.inspectionExpiry}
            onChange={(v) => set("inspectionExpiry", v)}
            placeholder="Select inspection expiry"
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          Expiries and odometer saved.
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !dirty}
        className="rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Saving…" : dirty ? "Save expiries" : "No changes"}
      </button>
    </form>
  );
}
