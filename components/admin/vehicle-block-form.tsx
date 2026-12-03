"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addVehicleBlock } from "@/app/(admin)/admin/(shell)/maintenance/actions";
import { DatePicker } from "@/components/customer/date-picker";
import { TimePicker } from "@/components/customer/time-picker";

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
    endTime: "23:45",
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
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccess(true);
      setForm({ startDateIso: "", startTime: "00:00", endDateIso: "", endTime: "23:45", reason: "" });
      router.refresh();
    });
  }

  if (!canWrite) {
    return (
      <p className="text-sm text-stone">
        Read-only access. Ask a manager to block dates.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-xs leading-relaxed text-stone">
        Blocks exclude this vehicle from bookings (maintenance, hold, or relocation). All fields are required.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">Start date *</span>
          <DatePicker
            ariaLabel="Block start date"
            value={form.startDateIso}
            onChange={(v) => set("startDateIso", v)}
            placeholder="Select start date"
            mode="pickup"
          />
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">Start time (NZ) *</span>
          <TimePicker
            ariaLabel="Block start time"
            value={form.startTime}
            onChange={(v) => set("startTime", v)}
          />
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">End date *</span>
          <DatePicker
            ariaLabel="Block end date"
            value={form.endDateIso}
            onChange={(v) => set("endDateIso", v)}
            placeholder="Select end date"
            fallbackViewIso={form.startDateIso || undefined}
            rangeStartIso={form.startDateIso || undefined}
            mode="return"
          />
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">End time (NZ) *</span>
          <TimePicker
            ariaLabel="Block end time"
            value={form.endTime}
            onChange={(v) => set("endTime", v)}
            align="right"
          />
        </div>
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-medium text-stone">Reason *</span>
          <input
            type="text"
            value={form.reason}
            onChange={(e) => set("reason", e.target.value)}
            required
            maxLength={200}
            placeholder="e.g. Scheduled service"
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          Vehicle block created.
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !canSubmit}
        className="rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Saving…" : "Block dates"}
      </button>
    </form>
  );
}
