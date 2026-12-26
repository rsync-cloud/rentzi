"use client";

import { DatePicker } from "@/components/customer/date-picker";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateBookingDatesAndLocations } from "@/app/(admin)/admin/(shell)/bookings/super-admin-actions";

const LOCKED_STATUSES = new Set(["Returned", "Closed", "Cancelled"]);
const BTN = "inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-[#0B3048] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0E5468] disabled:opacity-60";

type LocationOption = { id: string; name: string };

export function ReservationDatesInspectorButton({
  role,
  status,
  bookingId,
  updatedAtIso,
  pickupDateIso,
  pickupTime,
  returnDateIso,
  returnTime,
  pickupLocationId,
  returnLocationId,
  locations,
}: {
  role: "super_admin" | "manager" | "staff" | "read_only";
  status: string;
  bookingId: string;
  updatedAtIso: string;
  pickupDateIso: string;
  pickupTime: string;
  returnDateIso: string;
  returnTime: string;
  pickupLocationId: string;
  returnLocationId: string;
  locations: LocationOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [pDate, setPDate] = useState(pickupDateIso.slice(0, 10));
  const [pTime, setPTime] = useState(pickupTime);
  const [rDate, setRDate] = useState(returnDateIso.slice(0, 10));
  const [rTime, setRTime] = useState(returnTime);
  const [pLoc, setPLoc] = useState(pickupLocationId);
  const [rLoc, setRLoc] = useState(returnLocationId);

  if (role !== "super_admin" || LOCKED_STATUSES.has(status)) return null;

  function save() {
    setConfirmOpen(false);
    setError(null);
    startTransition(async () => {
      const res = await updateBookingDatesAndLocations({
        bookingId,
        expectedUpdatedAtIso: updatedAtIso,
        pickupDateIso: `${pDate}T00:00:00.000Z`,
        pickupTime: pTime,
        returnDateIso: `${rDate}T00:00:00.000Z`,
        returnTime: rTime,
        pickupLocationId: pLoc,
        returnLocationId: rLoc,
        confirmChange: true,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={() => { setError(null); setOpen(true); }} className={BTN}>
        Edit
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="eyebrow text-[#0B3048]">RESERVATION INSPECTOR</p>
                <h3 className="font-display text-lg font-bold text-ink">Dates, times &amp; locations</h3>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-stone hover:text-ink">
                Close
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
              {error && (
                <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-950">
                  {error}
                </p>
              )}

              <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone">Pickup</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0 [&_>_button]:!h-10 [&_>_button]:!min-h-10 [&_>_button]:!py-0 [&_>_button]:!leading-none"><DatePicker value={pDate} onChange={(val) => setPDate(val)} /></div>
                  <input type="time" value={pTime} onChange={(e) => setPTime(e.target.value)} className="rounded-xl border border-fog px-3 text-sm" />
                </div>
                <select value={pLoc} onChange={(e) => setPLoc(e.target.value)} className="w-full rounded-xl border border-fog px-3 text-sm">
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone">Return</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0 [&_>_button]:!h-10 [&_>_button]:!min-h-10 [&_>_button]:!py-0 [&_>_button]:!leading-none"><DatePicker value={rDate} onChange={(val) => setRDate(val)} /></div>
                  <input type="time" value={rTime} onChange={(e) => setRTime(e.target.value)} className="rounded-xl border border-fog px-3 text-sm" />
                </div>
                <select value={rLoc} onChange={(e) => setRLoc(e.target.value)} className="w-full rounded-xl border border-fog px-3 text-sm">
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-fog px-3 py-1.5 text-xs font-semibold text-ink">
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={() => setConfirmOpen(true)} className={BTN}>
                Review &amp; save
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-display text-lg font-bold text-ink">Confirm Changes</h3>
            <p className="text-xs text-stone">
              Pickup: {pDate} {pTime} · Return: {rDate} {rTime}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmOpen(false)} className="rounded-lg border border-fog px-3 py-1.5 text-xs font-semibold text-ink">
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={save} className={BTN}>
                {pending ? "Saving…" : "Confirm & save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
