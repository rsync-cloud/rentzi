import { FieldHint } from "@/components/ui/field-hint";
"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addServiceRecord } from "@/app/(admin)/admin/(shell)/maintenance/actions";

type ServiceType = "Service" | "Repair" | "Inspection" | "WOF" | "Rego" | "Other";

const TYPE_TO_EXPIRY: Record<ServiceType, { label: string; suggestMonths: number } | null> = {
  Service: { label: "New service due date", suggestMonths: 6 },
  WOF: { label: "New WOF expiry", suggestMonths: 12 },
  Rego: { label: "New registration expiry", suggestMonths: 12 },
  Inspection: { label: "New inspection expiry", suggestMonths: 12 },
  Repair: null,
  Other: null,
};

function suggestExpiryDate(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function ServiceRecordForm({
  vehicleId,
  currentOdometer,
  canWrite,
}: {
  vehicleId: string;
  currentOdometer: number;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    odometer: "",
    type: "Service" as ServiceType,
    cost: "",
    provider: "",
    notes: "",
    newExpiryDate: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  const expiryConfig = TYPE_TO_EXPIRY[form.type];

  // Auto-suggest an expiry date when type changes (once), unless user has already set one
  useEffect(() => {
    if (!expiryConfig) {
      // Repair / Other - clear
      if (form.newExpiryDate !== "") {
        setForm((f) => ({ ...f, newExpiryDate: "" }));
      }
      return;
    }
    // Only auto-fill if the field is currently empty
    if (form.newExpiryDate === "") {
      setForm((f) => ({ ...f, newExpiryDate: suggestExpiryDate(expiryConfig.suggestMonths) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.type]);

  const canSubmit =
    form.date.length > 0 &&
    form.odometer.length > 0 &&
    form.type.length > 0;

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    setSuccess(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      // Convert Cost from dollars (user input) to cents (what the action expects)
      const payload = {
        ...form,
        cost: String(Math.round((parseFloat(form.cost) || 0) * 100)),
      };
      const res = await addServiceRecord(vehicleId, payload);
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      // Reset form but keep sensible defaults
      setForm({
        date: new Date().toISOString().slice(0, 10),
        odometer: "",
        type: "Service",
        cost: "",
        provider: "",
        notes: "",
        newExpiryDate: suggestExpiryDate(6),
      });
      router.refresh();
    });
  }

  if (!canWrite) {
    return (
      <div className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-2">LOG SERVICE RECORD</p>
        <p className="text-sm text-stone">Read-only access. Ask a manager to log service records.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-sm border border-fog bg-white p-5 space-y-4">
      <p className="eyebrow">LOG SERVICE RECORD</p>
      <p className="text-xs text-stone">
        Records the entry in Service History and (for WOF / Rego / Inspection / Service types)
        also updates the vehicle&apos;s expiry field so the compliance table stays accurate.
        The suggested expiry is a default - override it with the date on your paperwork.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Date *</span>
          <input type="date" value={form.date} onChange={(e) => set("date", e.target.value)}
            required className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Odometer (km) *</span>
          <input type="number" value={form.odometer} onChange={(e) => set("odometer", e.target.value)}
            required placeholder={`Last recorded: ${currentOdometer.toLocaleString()} km`}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Type *</span>
          <select value={form.type} onChange={(e) => set("type", e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
            <option value="Service">Service</option>
            <option value="Repair">Repair</option>
            <option value="Inspection">Inspection</option>
            <option value="WOF">WOF</option>
            <option value="Rego">Rego</option>
            <option value="Other">Other</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Cost (NZD - e.g. 30 or 30.50)</span>
          <input type="number" min={0} step="0.01" value={form.cost} onChange={(e) => set("cost", e.target.value)}
            placeholder="e.g. 30.00" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Provider</span>
          <input type="text" value={form.provider} onChange={(e) => set("provider", e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Notes</span>
          <input type="text" value={form.notes} onChange={(e) => set("notes", e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </label>
      </div>

      {expiryConfig && (
        <div className="rounded-sm border border-sage/40 bg-sage/5 p-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">
              {expiryConfig.label} <span className="text-rust">(updates the compliance column)</span>
            </span>
            <input type="date" value={form.newExpiryDate} onChange={(e) => set("newExpiryDate", e.target.value)}
              className="w-48 rounded-sm border border-fog bg-white px-3 py-2 text-sm" />
          </label>
          <p className="mt-1 text-[11px] text-stone">
            Defaults to +{expiryConfig.suggestMonths} months from today. Change it to match the actual expiry on your paperwork. Clearing this field means only the Service History entry is logged and the compliance column is unchanged.
          </p>
        </div>
      )}

      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Recorded.</p>}

      <button type="submit" disabled={pending || !canSubmit}
        className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40">
        {pending ? "Saving..." : "Log service"}
      </button>
    </form>
  );
}
