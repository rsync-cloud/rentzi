"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { extendBooking } from "@/app/(admin)/admin/(shell)/bookings/actions";
import { formatNZD } from "@/lib/format";

export function ExtendBookingModal({
  bookingId,
  reference,
  vehicleName,
  currentReturnDateIso,
  pickupDateIso,
  currentTotal,
  onClose,
}: {
  bookingId: string;
  reference: string;
  vehicleName: string;
  currentReturnDateIso: string;
  pickupDateIso: string;
  currentTotal: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const [dateStr, setDateStr] = useState(() => {
    const d = new Date(currentReturnDateIso);
    return d.toISOString().slice(0, 10);
  });
  const [timeStr, setTimeStr] = useState(() => {
    const d = new Date(currentReturnDateIso);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  });
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ newTotal: number; additionalCharge: number } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await extendBooking({
        bookingId,
        newReturnDate: dateStr,
        newReturnTime: timeStr,
      });
      if (!res.ok) { setError(res.error); return; }
      setResult({ newTotal: res.newTotal, additionalCharge: res.additionalCharge });
      router.refresh();
    });
  }

  if (result) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
        <div className="w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl">
          <h2 className="font-display text-lg font-semibold text-ink">Booking extended</h2>
          <p className="mt-2 text-sm text-stone">
            New total: <span className="price-mono text-ink">{formatNZD(result.newTotal)}</span>
          </p>
          <p className="mt-1 text-sm text-stone">
            {result.additionalCharge > 0 ? (
              <>
                Additional charge: <span className="price-mono text-rust">{formatNZD(result.additionalCharge)}</span>
                <br />
                <span className="text-xs">Collect from customer at return, or send a Stripe payment link.</span>
              </>
            ) : result.additionalCharge < 0 ? (
              <>Refund due: <span className="price-mono text-success">{formatNZD(Math.abs(result.additionalCharge))}</span></>
            ) : (
              "No change in total."
            )}
          </p>
          <div className="mt-4 flex justify-end">
            <button onClick={onClose} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark">
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl">
        <h2 className="font-display text-lg font-semibold text-ink">Extend booking</h2>
        <p className="mt-1 text-xs text-stone">{reference} - {vehicleName}</p>
        <p className="mt-3 text-xs text-stone">
          Current return: <span className="text-ink">
            {new Date(currentReturnDateIso).toLocaleString("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium", timeStyle: "short" })}
          </span>
        </p>
        <p className="text-xs text-stone">
          Current total: <span className="price-mono text-ink">{formatNZD(currentTotal)}</span>
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">New return date</label>
            <input
              type="date"
              value={dateStr}
              min={new Date(pickupDateIso).toISOString().slice(0, 10)}
              onChange={(e) => setDateStr(e.target.value)}
              required
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">New return time</label>
            <input
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              required
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
          </div>
        </div>
        <p className="mt-3 text-[11px] text-stone">
          System checks for conflicts against other bookings and recalculates the total. Extending into another booking&apos;s slot is rejected.
        </p>
        {error && <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={pending} className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60">
            Cancel
          </button>
          <button type="submit" disabled={pending} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
            {pending ? "Extending..." : "Extend"}
          </button>
        </div>
      </form>
    </div>
  );
}
