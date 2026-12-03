"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addServiceRecord } from "@/app/(admin)/admin/(shell)/maintenance/actions";
import { CustomDropdown } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";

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

  useEffect(() => {
    if (!expiryConfig) {
      if (form.newExpiryDate !== "") {
        setForm((f) => ({ ...f, newExpiryDate: "" }));
      }
      return;
    }
    if (form.newExpiryDate === "") {
      setForm((f) => ({ ...f, newExpiryDate: suggestExpiryDate(expiryConfig.suggestMonths) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.type]);

  const canSubmit = form.date.length > 0 && form.odometer.length > 0 && form.type.length > 0;

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    setSuccess(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      const payload = {
        ...form,
        cost: String(Math.round((parseFloat(form.cost) || 0) * 100)),
      };
      const res = await addServiceRecord(vehicleId, payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccess(true);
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
      <p className="text-sm text-stone">
        Read-only access. Ask a manager to log service records.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-xs leading-relaxed text-stone">
        Logs the entry in Service History and (for WOF, Rego, Inspection, or Service) can also update the matching compliance expiry date.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">Date *</span>
          <DatePicker
            ariaLabel="Service record date"
            value={form.date}
            onChange={(v) => set("date", v)}
            placeholder="Select date"
          />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Odometer (km) *</span>
          <input
            type="number"
            value={form.odometer}
            onChange={(e) => set("odometer", e.target.value)}
            required
            placeholder={`Last recorded: ${currentOdometer.toLocaleString()} km`}
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">Type *</span>
          <CustomDropdown
            ariaLabel="Service record type"
            value={form.type}
            onChange={(val) => set("type", val as ServiceType)}
            options={[
              { value: "Service", label: "Service" },
              { value: "Repair", label: "Repair" },
              { value: "Inspection", label: "Inspection" },
              { value: "WOF", label: "WOF" },
              { value: "Rego", label: "Rego" },
              { value: "Other", label: "Other" },
            ]}
          />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Cost (NZD)</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={form.cost}
            onChange={(e) => set("cost", e.target.value)}
            placeholder="e.g. 30.00"
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Provider</span>
          <input
            type="text"
            value={form.provider}
            onChange={(e) => set("provider", e.target.value)}
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Notes</span>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
      </div>

      {expiryConfig && (
        <div className="rounded-2xl border border-fog bg-bone/70 p-4">
          <div className="max-w-[240px]">
            <span className="mb-1.5 block text-xs font-medium text-stone">
              {expiryConfig.label} <span className="font-semibold text-rust">(updates compliance date)</span>
            </span>
            <DatePicker
              ariaLabel={expiryConfig.label}
              value={form.newExpiryDate}
              onChange={(v) => set("newExpiryDate", v)}
              placeholder="Select expiry date"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-stone">
            Defaults to +{expiryConfig.suggestMonths} months. Adjust to match paperwork or clear to log history without changing the expiry column.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          Service record saved.
        </p>
      )}

      <button
        type="submit"
        disabled={pending || !canSubmit}
        className="rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Saving…" : "Log service"}
      </button>
    </form>
  );
}
