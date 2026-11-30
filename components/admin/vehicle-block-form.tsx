import { FieldHint } from "@/components/ui/field-hint";
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addVehicleBlock } from "@/app/(admin)/admin/(shell)/maintenance/actions";

export function VehicleBlockForm({
  vehicleId,
  canWrite,
}: {
  vehicleId: string;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    startDateIso: "",
    startTime: "00:00",
    endDateIso: "",
    endTime: "23:59",
    reason: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  const canSubmit =
    form.startDateIso.length > 0 &&
    form.endDateIso.length > 0 &&
    form.reason.trim().length > 0;

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    setSuccess(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      const res = await addVehicleBlock(vehicleId, form);
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      setForm({ startDateIso: "", startTime: "00:00", endDateIso: "", endTime: "23:59", reason: "" });
      router.refresh();
    });
  }

  if (!canWrite) {
    return (
      <div className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-2">BLOCK DATES</p>
        <p className="text-sm text-stone">Read-only access. Ask a manager to block dates.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-sm border border-fog bg-white p-5 space-y-3">
      <p className="eyebrow">BLOCK DATES</p>
      <p className="text-xs text-stone">
        Blocks exclude the vehicle from bookings (maintenance, hold, relocation).
        All fields are required.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Start date *</span>
          <input
            type="date"
            value={form.startDateIso}
            onChange={(e) => set("startDateIso", e.target.value)}
            required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Start time (NZ) *</span>
          <input
            type="time"
            value={form.startTime}
            onChange={(e) => set("startTime", e.target.value)}
            required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">End date *</span>
          <input
            type="date"
            value={form.endDateIso}
            onChange={(e) => set("endDateIso", e.target.value)}
            required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">End time (NZ) *</span>
          <input
            type="time"
            value={form.endTime}
            onChange={(e) => set("endTime", e.target.value)}
            required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-stone">Reason *</span>
          <input
            type="text"
            value={form.reason}
            onChange={(e) => set("reason", e.target.value)}
            required
            maxLength={200}
            placeholder="e.g. Scheduled service"
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>
      </div>
      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Block created.</p>}
      <button
        type="submit"
        disabled={pending || !canSubmit}
        className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Saving..." : "Block dates"}
      </button>
    </form>
  );
}
