import { FieldHint } from "@/components/ui/field-hint";
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateVehicleExpiries } from "@/app/(admin)/admin/(shell)/maintenance/actions";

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

  // Read-only view
  if (!canWrite) {
    return (
      <div className="rounded-sm border border-fog bg-white p-5 space-y-3">
        <p className="eyebrow">EXPIRIES & ODOMETER</p>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-stone">Odometer</dt><dd className="price-mono text-ink">{initial.odometer} km</dd></div>
          <div><dt className="text-xs text-stone">WOF expiry</dt><dd className="text-ink">{initial.wofExpiry || "-"}</dd></div>
          <div><dt className="text-xs text-stone">Rego expiry</dt><dd className="text-ink">{initial.regoExpiry || "-"}</dd></div>
          <div><dt className="text-xs text-stone">Service due</dt><dd className="text-ink">{initial.serviceDueDate || "-"}</dd></div>
          <div><dt className="text-xs text-stone">Service due odometer</dt><dd className="text-ink">{initial.serviceDueOdometer || "-"}</dd></div>
          <div><dt className="text-xs text-stone">Inspection expiry</dt><dd className="text-ink">{initial.inspectionExpiry || "-"}</dd></div>
        </dl>
        <p className="text-xs text-stone">Read-only access. Ask a manager to update.</p>
      </div>
    );
  }

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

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
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="rounded-sm border border-fog bg-white p-5 space-y-4">
      <p className="eyebrow">EXPIRIES & ODOMETER</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <F label="Odometer (km)" type="number" value={form.odometer} onChange={(v) => set("odometer", v)} />
        <F label="WOF expiry" type="date" value={form.wofExpiry} onChange={(v) => set("wofExpiry", v)} />
        <F label="Rego expiry" type="date" value={form.regoExpiry} onChange={(v) => set("regoExpiry", v)} />
        <F label="Service due date" type="date" value={form.serviceDueDate} onChange={(v) => set("serviceDueDate", v)} />
        <F label="Service due odometer" type="number" value={form.serviceDueOdometer} onChange={(v) => set("serviceDueOdometer", v)} />
        <F label="Inspection expiry" type="date" value={form.inspectionExpiry} onChange={(v) => set("inspectionExpiry", v)} />
      </div>
      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}
      <button type="submit" disabled={pending || !dirty}
        className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40">
        {pending ? "Saving..." : dirty ? "Save expiries" : "No changes"}
      </button>
    </form>
  );
}

function F({ label, type = "text", value, onChange }: {
  label: string; type?: string; value: string; onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-stone">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
    </label>
  );
}
