"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOperationalSettingsAction } from "@/app/(admin)/admin/(shell)/settings/operational-actions";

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

  const isDirty =
    holdMinutes !== snapshot.bookingHoldMinutes ||
    resumeHours !== snapshot.bookingResumeHours ||
    oneWayFee !== snapshot.oneWayFeeCents / 100 ||
    minDriverAge !== snapshot.minDriverAge ||
    maxWindow !== snapshot.maxBookingWindowDays ||
    searchTimeMin !== snapshot.searchTimeMin ||
    searchTimeMax !== snapshot.searchTimeMax ||
    bookingBufferMinutes !== (snapshot.bookingBufferMinutes ?? 60) ||
    gracePeriodMinutes !== (snapshot.gracePeriodMinutes ?? 59) ||
    depositPercent !== (snapshot.depositPercent ?? 20) ||
    reservationExpiryHours !== (snapshot.reservationExpiryHours ?? 24) ||
    strictReservationMode !== (snapshot.strictReservationMode ?? false) ||
    autoRefundOnCustomerCancel !== (snapshot.autoRefundOnCustomerCancel ?? false);

  function openConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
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
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow">OPERATIONAL SETTINGS</p>

        <Field label="Booking hold time (minutes)" hint="How long a vehicle is held while the customer completes the booking flow. Default: 15." value={holdMinutes} onChange={setHoldMinutes} min={1} max={120} />
        <Field label="Resume link expiry (hours)" hint="How long the emailed 'resume booking' link stays valid. Default: 24." value={resumeHours} onChange={setResumeHours} min={1} max={720} />
        <Field label="One-way fee (NZD)" hint="Charged when pickup and return cities differ. Default: 75." value={oneWayFee} onChange={setOneWayFee} min={0} step={0.01} prefix="$" />
        <Field label="Minimum driver age (years)" hint="Younger drivers are rejected at step 4. Default: 20." value={minDriverAge} onChange={setMinDriverAge} min={16} max={30} />
        <Field label="Maximum booking window (days ahead)" hint="How far in advance customers can book. Default: 365." value={maxWindow} onChange={setMaxWindow} min={1} max={730} />

        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Booking buffer (minutes)</label>
          <input
            type="number"
            min={0}
            max={480}
            value={bookingBufferMinutes}
            onChange={(e) => setBookingBufferMinutes(Math.max(0, parseInt(e.target.value, 10) || 0))}
            className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
          />
          <p className="mt-1 text-[11px] text-stone">
            Gap enforced between bookings. Return at 9:00 means next pickup can start at 9:00 + buffer. Default: 60 min. Set 0 to allow back-to-back.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Return grace period (minutes)</label>
          <input
            type="number"
            min={0}
            max={240}
            value={gracePeriodMinutes}
            onChange={(e) => setGracePeriodMinutes(Math.max(0, parseInt(e.target.value, 10) || 0))}
            className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
          />
          <p className="mt-1 text-[11px] text-stone">
            How long past the return time before an extra day is charged. A 1-day rental returned 30 min late is still 1 day if grace is 59. Default: 59 min. Set 0 to charge from minute 1.
          </p>
        </div>

        <div className="border-t border-fog pt-4">
          <p className="eyebrow mb-3">RESERVATION & DEPOSIT</p>

          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone">Deposit percentage (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={5}
                value={depositPercent}
                onChange={(e) => setDepositPercent(Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)))}
                className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
              />
              <p className="mt-1 text-[11px] text-stone">
                Percentage of total the customer can pay upfront to lock in the booking. Balance collected at pickup. Default: 20. Set 0 to disable deposit option.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone">Reservation expiry (hours)</label>
              <input
                type="number"
                min={1}
                max={168}
                value={reservationExpiryHours}
                onChange={(e) => setReservationExpiryHours(Math.max(1, Math.min(168, parseInt(e.target.value, 10) || 24)))}
                className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
              />
              <p className="mt-1 text-[11px] text-stone">
                How long an unpaid reservation is held before the vehicle is released. Default: 24 hours.
              </p>
            </div>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={strictReservationMode}
                onChange={(e) => setStrictReservationMode(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded-sm border border-fog"
              />
              <span>
                <span className="block text-xs font-medium text-stone">Strict reservation mode</span>
                <span className="mt-0.5 block text-[11px] text-stone">
                  When ON, an unpaid reservation blocks other customers from booking the same vehicle for overlapping dates. When OFF, only Confirmed bookings block. Default: OFF (recommended - reduces lost sales).
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="border-t border-fog pt-4">
          <p className="eyebrow mb-3">CANCELLATION & REFUNDS</p>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={autoRefundOnCustomerCancel}
              onChange={(e) => setAutoRefundOnCustomerCancel(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded-sm border border-fog"
            />
            <span>
              <span className="block text-xs font-medium text-stone">Auto-refund on customer cancellation</span>
              <span className="mt-0.5 block text-[11px] text-stone">
                When ON, customer cancellations trigger an immediate Stripe refund per the cancellation policy tier.
                When OFF (default), the refund is queued for admin review - the customer is emailed that the refund
                is being processed, and staff are notified (priority, bypasses quiet hours) to issue it manually from
                the booking detail page.
              </span>
            </span>
          </label>
        </div>

        <div className="border-t border-fog pt-4">
          <p className="eyebrow mb-3">SEARCH TIME RANGE</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone">Earliest allowed time</label>
            <input type="time" value={searchTimeMin} onChange={(e) => setSearchTimeMin(e.target.value)}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono" />
            <p className="mt-1 text-[11px] text-stone">
              Applies to both pickup and return time pickers. Default: 05:00
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">Latest allowed time</label>
            <input type="time" value={searchTimeMax} onChange={(e) => setSearchTimeMax(e.target.value)}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono" />
              <p className="mt-1 text-[11px] text-stone">
                Must be later than the earliest time. Default: 23:00
              </p>
            </div>
          </div>
        </div>

        {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
        {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}

        <p className="text-xs text-stone">
          {!isDirty ? "No changes to save" : "Unsaved changes"}
        </p>

        <button type="submit" disabled={pending || !isDirty}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40">
          {pending ? "Saving…" : "Save"}
        </button>
      </form>

      <dialog ref={dialogRef} className="m-auto w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl backdrop:bg-ink/50">
        <h2 className="text-lg text-ink">Confirm operational change</h2>
        <ul className="mt-2 space-y-1 text-xs text-stone">
          <li>- Hold time: <span className="price-mono text-ink">{holdMinutes} min</span></li>
          <li>- Resume link: <span className="price-mono text-ink">{resumeHours} hrs</span></li>
          <li>- One-way fee: <span className="price-mono text-ink">${oneWayFee.toFixed(2)}</span></li>
          <li>- Min driver age: <span className="price-mono text-ink">{minDriverAge}</span></li>
          <li>- Max window: <span className="price-mono text-ink">{maxWindow} days</span></li>
          <li>- Booking buffer: <span className="price-mono text-ink">{bookingBufferMinutes} min</span></li>
          <li>- Return grace: <span className="price-mono text-ink">{gracePeriodMinutes} min</span></li>
          <li>- Deposit: <span className="price-mono text-ink">{depositPercent}%</span></li>
          <li>- Reservation expiry: <span className="price-mono text-ink">{reservationExpiryHours} hrs</span></li>
          <li>- Strict reservation mode: <span className="price-mono text-ink">{strictReservationMode ? "ON" : "OFF"}</span></li>
          <li>- Auto-refund on cancel: <span className="price-mono text-ink">{autoRefundOnCustomerCancel ? "ON" : "OFF"}</span></li>
          <li>- Search time range: <span className="price-mono text-ink">{searchTimeMin}-{searchTimeMax} NZ</span></li>
        </ul>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => dialogRef.current?.close()} className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone">Cancel</button>
          <button onClick={commit} disabled={pending} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
            {pending ? "Saving…" : "Yes, save"}
          </button>
        </div>
      </dialog>
    </>
  );
}

function Field({
  label, hint, value, onChange, min, max, step, prefix,
}: {
  label: string; hint: string; value: number; onChange: (v: number) => void;
  min: number; max?: number; step?: number; prefix?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-stone">{label}</label>
      <div className="flex items-center gap-2">
        {prefix && <span className="text-sm text-stone">{prefix}</span>}
        <input type="number" min={min} max={max} step={step ?? 1} value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono" />
      </div>
      <p className="mt-1 text-[11px] text-stone">{hint}</p>
    </div>
  );
}
