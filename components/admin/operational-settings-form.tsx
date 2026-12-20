"use client";

import { ValueStepper } from "@/components/admin/value-stepper";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOperationalSettingsAction } from "@/app/(admin)/admin/(shell)/settings/operational-actions";
import { TimePicker } from "@/components/customer/time-picker";

type Initial = {
  bookingHoldMinutes: number;
  bookingResumeHours: number;
  oneWayFeeCents: number;
  minDriverAge: number;
  maxBookingWindowDays: number;
  searchTimeMin: string;
  searchTimeMax: string;
  bookingBufferMinutes: number;
  gracePeriodMinutes: number;
  depositPercent: number;
  reservationExpiryHours: number;
  strictReservationMode: boolean;
  autoRefundOnCustomerCancel: boolean;
};

export function OperationalSettingsForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [snapshot] = useState(initial);
  const [holdMinutes, setHoldMinutes] = useState(initial.bookingHoldMinutes);
  const [resumeHours, setResumeHours] = useState(initial.bookingResumeHours);
  const [oneWayFee, setOneWayFee] = useState(initial.oneWayFeeCents / 100);
  const [minDriverAge, setMinDriverAge] = useState(initial.minDriverAge);
  const [maxWindow, setMaxWindow] = useState(initial.maxBookingWindowDays);
  const [searchTimeMin, setSearchTimeMin] = useState(initial.searchTimeMin);
  const [searchTimeMax, setSearchTimeMax] = useState(initial.searchTimeMax);
  const [bookingBufferMinutes, setBookingBufferMinutes] = useState(initial.bookingBufferMinutes ?? 60);
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState(initial.gracePeriodMinutes ?? 59);
  const [depositPercent, setDepositPercent] = useState(initial.depositPercent ?? 20);
  const [reservationExpiryHours, setReservationExpiryHours] = useState(initial.reservationExpiryHours ?? 24);
  const [strictReservationMode, setStrictReservationMode] = useState(initial.strictReservationMode ?? false);
  const [autoRefundOnCustomerCancel, setAutoRefundOnCustomerCancel] = useState(initial.autoRefundOnCustomerCancel ?? false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const changes = useMemo(() => {
    const out: Array<{ label: string; before: string; after: string }> = [];
    const pushIf = (label: string, beforeVal: string | number | boolean, afterVal: string | number | boolean) => {
      if (beforeVal !== afterVal) {
        out.push({
          label,
          before: typeof beforeVal === "boolean" ? (beforeVal ? "ON" : "OFF") : String(beforeVal),
          after: typeof afterVal === "boolean" ? (afterVal ? "ON" : "OFF") : String(afterVal),
        });
      }
    };
    pushIf("Booking hold time", `${snapshot.bookingHoldMinutes} min`, `${holdMinutes} min`);
    pushIf("Resume link expiry", `${snapshot.bookingResumeHours} hrs`, `${resumeHours} hrs`);
    pushIf("One-way fee", `$${(snapshot.oneWayFeeCents / 100).toFixed(2)}`, `$${oneWayFee.toFixed(2)}`);
    pushIf("Minimum driver age", `${snapshot.minDriverAge} yrs`, `${minDriverAge} yrs`);
    pushIf("Max booking window", `${snapshot.maxBookingWindowDays} days`, `${maxWindow} days`);
    pushIf("Booking buffer", `${snapshot.bookingBufferMinutes ?? 60} min`, `${bookingBufferMinutes} min`);
    pushIf("Return grace period", `${snapshot.gracePeriodMinutes ?? 59} min`, `${gracePeriodMinutes} min`);
    pushIf("Deposit percentage", `${snapshot.depositPercent ?? 20}%`, `${depositPercent}%`);
    pushIf("Reservation expiry", `${snapshot.reservationExpiryHours ?? 24} hrs`, `${reservationExpiryHours} hrs`);
    pushIf("Strict reservation mode", Boolean(snapshot.strictReservationMode), strictReservationMode);
    pushIf("Auto-refund on cancel", Boolean(snapshot.autoRefundOnCustomerCancel), autoRefundOnCustomerCancel);
    pushIf("Earliest search time", snapshot.searchTimeMin, searchTimeMin);
    pushIf("Latest search time", snapshot.searchTimeMax, searchTimeMax);
    return out;
  }, [
    snapshot,
    holdMinutes,
    resumeHours,
    oneWayFee,
    minDriverAge,
    maxWindow,
    bookingBufferMinutes,
    gracePeriodMinutes,
    depositPercent,
    reservationExpiryHours,
    strictReservationMode,
    autoRefundOnCustomerCancel,
    searchTimeMin,
    searchTimeMax,
  ]);

  const isDirty = changes.length > 0;

  function openConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!isDirty) return;
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        const res = await saveOperationalSettingsAction({
          bookingHoldMinutes: holdMinutes,
          bookingResumeHours: resumeHours,
          oneWayFeeCents: Math.round(oneWayFee * 100),
          minDriverAge,
          maxBookingWindowDays: maxWindow,
          searchTimeMin,
          searchTimeMax,
          bookingBufferMinutes,
          gracePeriodMinutes,
          depositPercent,
          reservationExpiryHours,
          strictReservationMode,
          autoRefundOnCustomerCancel,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(true);
        router.refresh();
      } catch {
        setError("Failed to save operational settings. Please reload and try again.");
      }
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-5">
        <p className="eyebrow">OPERATIONAL SETTINGS</p>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Booking hold time (minutes)" hint="Default: 15 min." value={holdMinutes} onChange={setHoldMinutes} min={1} max={120} />
          <Field label="Resume link expiry (hours)" hint="Default: 24 hrs." value={resumeHours} onChange={setResumeHours} min={1} max={720} />
          <Field label="One-way fee (NZD)" hint="Default: $75." value={oneWayFee} onChange={setOneWayFee} min={0} step={0.01} prefix="$" />
          <Field label="Minimum driver age (years)" hint="Default: 20." value={minDriverAge} onChange={setMinDriverAge} min={16} max={30} />
          <Field label="Maximum booking window (days ahead)" hint="Default: 365." value={maxWindow} onChange={setMaxWindow} min={1} max={730} />
          <Field label="Booking buffer (minutes)" hint="Gap between bookings. Default: 60." value={bookingBufferMinutes} onChange={setBookingBufferMinutes} min={0} max={480} />
          <Field label="Return grace period (minutes)" hint="Late buffer before extra day. Default: 59." value={gracePeriodMinutes} onChange={setGracePeriodMinutes} min={0} max={240} />
        </div>

        <div className="rounded-2xl border border-[#0B3048]/15 bg-[#FAFBFD] p-4 space-y-3">
          <p className="eyebrow">RESERVATION &amp; DEPOSIT</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Deposit percentage (%)" hint="Upfront share to lock booking. Default: 20." value={depositPercent} onChange={setDepositPercent} min={0} max={100} step={5} />
            <Field label="Reservation expiry (hours)" hint="Unpaid hold duration. Default: 24." value={reservationExpiryHours} onChange={setReservationExpiryHours} min={1} max={168} />
          </div>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={strictReservationMode}
              onChange={(e) => setStrictReservationMode(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#0B3048]/30 accent-[#0B3048]"
            />
            <span>
              <span className="block text-xs font-semibold text-ink">Strict reservation mode</span>
              <span className="mt-0.5 block text-[11px] text-stone">
                When ON, unpaid reservations block overlapping bookings. When OFF, only Confirmed bookings block.
              </span>
            </span>
          </label>
        </div>

        <div className="rounded-2xl border border-[#0B3048]/15 bg-[#FAFBFD] p-5">
          <p className="eyebrow mb-2">CANCELLATION &amp; REFUNDS</p>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={autoRefundOnCustomerCancel}
              onChange={(e) => setAutoRefundOnCustomerCancel(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#0B3048]/30 accent-[#0B3048]"
            />
            <span>
              <span className="block text-xs font-semibold text-ink">Auto-refund on customer cancellation</span>
              <span className="mt-0.5 block text-[11px] text-stone">
                When ON, customer cancellations trigger an immediate Stripe refund per policy tier. When OFF, refunds queue for admin review.
              </span>
            </span>
          </label>
        </div>

        <div className="rounded-2xl border border-[#0B3048]/15 bg-[#FAFBFD] p-4 space-y-2.5">
          <p className="eyebrow">SEARCH TIME RANGE</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="searchTimeMin" className="mb-1.5 block text-xs font-semibold text-stone">
                Earliest allowed time
              </label>
              <TimePicker
                id="searchTimeMin"
                ariaLabel="Earliest allowed time"
                value={searchTimeMin}
                onChange={setSearchTimeMin}
              />
              <p className="mt-1 text-[11px] text-stone">Default: 05:00</p>
            </div>
            <div>
              <label htmlFor="searchTimeMax" className="mb-1.5 block text-xs font-semibold text-stone">
                Latest allowed time
              </label>
              <TimePicker
                id="searchTimeMax"
                ariaLabel="Latest allowed time"
                value={searchTimeMax}
                onChange={setSearchTimeMax}
              />
              <p className="mt-1 text-[11px] text-stone">Must be later than earliest time. Default: 23:00</p>
            </div>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950">
            {error}
          </p>
        )}
        {success && (
          <p className="rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-950">
            Saved. Changes are live.
          </p>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-[#0B3048]/15 pt-4">
          <p className="text-xs text-stone">
            {isDirty ? `${changes.length} setting change${changes.length === 1 ? "" : "s"} pending` : ""}
          </p>
          <button
            type="submit"
            disabled={pending || !isDirty}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#B9F12F] px-5 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] transition-all hover:bg-[#C7F64B] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>

      <dialog
        ref={dialogRef}
        className="m-auto w-full max-w-lg rounded-2xl border border-[#0B3048]/15 bg-white p-6 shadow-2xl backdrop:bg-[#0B3048]/50 backdrop:backdrop-blur-[2px]"
      >
        <p className="eyebrow text-[#0B3048]">CONFIRM CHANGES</p>
        <h2 className="mt-1 font-display text-lg font-semibold text-ink">
          Save operational settings ({changes.length})?
        </h2>
        <ul className="mt-3 max-h-64 divide-y divide-[#0B3048]/10 overflow-y-auto rounded-xl border border-[#0B3048]/10 bg-[#FAFBFD] px-3.5 text-xs text-[#0B3048]">
          {changes.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-2 py-2">
              <span className="font-medium text-ink">{c.label}</span>
              <span className="price-mono text-stone">
                {c.before} &rarr; <strong className="text-ink">{c.after}</strong>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-[#0B3048]/15 bg-white px-4 text-xs font-bold text-[#0B3048] hover:bg-[#ECEEF3]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={commit}
            disabled={pending}
            className="inline-flex h-9 items-center justify-center rounded-xl bg-[#B9F12F] px-4 text-xs font-extrabold text-[#0B3048] transition-all hover:bg-[#C7F64B] disabled:opacity-50"
          >
            {pending ? "Saving..." : "Yes, apply changes"}
          </button>
        </div>
      </dialog>
    </>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  step,
  prefix,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max?: number;
  step?: number;
  prefix?: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-stone">{label}</label>
      <div className="flex items-center gap-2">
        {prefix && <span className="text-sm font-medium text-stone">{prefix}</span>}
        <ValueStepper
      value={Number(value) || 0}
      onChange={(next) => onChange(next)}
      min={0}
      step={1}
      ariaLabel={label ?? "Operational value"}
    />
      </div>
      <p className="mt-1 text-[11px] text-stone">{hint}</p>
    </div>
  );
}
