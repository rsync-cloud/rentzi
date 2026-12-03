"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markNoShow } from "@/app/(admin)/admin/(shell)/pickups/actions";
import { InspectionModal } from "@/components/admin/inspection-modal";

type BookingSummary = {
  id: string;
  reference: string;
  status: string;
  vehicleName: string;
  vehicleRego: string;
  vehicleOdometer: number;
  pickupOdometer: number | null;
  pickupFuelLevel: string | null;
  pickupDateIso: string;
  returnDateIso: string;
};

export function PickupRowActions({
  booking,
  mode,
  canWrite,
}: {
  booking: BookingSummary;
  mode: "pickup" | "return";
  canWrite: boolean;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [noShowOpen, setNoShowOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function runNoShow() {
    setError(null);
    startTransition(async () => {
      const res = await markNoShow(booking.id, reason);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNoShowOpen(false);
      setReason("");
      router.refresh();
    });
  }

  if (!canWrite) return <span className="text-xs text-stone">Read-only</span>;

  const canCheckIn = mode === "pickup" && booking.status === "Confirmed";
  const canCheckOut =
    mode === "return" && (booking.status === "Hired" || booking.status === "Overdue");

  return (
    <div>
      <div className="inline-flex items-center justify-end gap-2">
        {canCheckIn && (
          <>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
            >
              Check in
            </button>
            <button
              type="button"
              onClick={() => setNoShowOpen(true)}
              className="rounded-full border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-600 hover:text-white"
            >
              No-show
            </button>
          </>
        )}
        {canCheckOut && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rounded-full bg-rust px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rust-dark"
          >
            Check out
          </button>
        )}
        {!canCheckIn && !canCheckOut && <span className="text-xs text-stone">-</span>}
      </div>

      {error && <p className="mt-1 text-[10px] font-medium text-rose-800">{error}</p>}

      {modalOpen && (
        <InspectionModal
          key={`${booking.id}-${mode}`}
          mode={mode}
          bookingId={booking.id}
          reference={booking.reference}
          vehicleName={booking.vehicleName}
          vehicleRego={booking.vehicleRego}
          currentVehicleOdometer={booking.vehicleOdometer}
          pickupOdometer={booking.pickupOdometer}
          pickupFuelLevel={booking.pickupFuelLevel}
          pickupDateIso={booking.pickupDateIso}
          returnDateIso={booking.returnDateIso}
          onClose={() => setModalOpen(false)}
        />
      )}

      {noShowOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 text-left backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-fog bg-white p-6 shadow-2xl">
            <p className="eyebrow text-rose-800">NO-SHOW</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">
              Mark {booking.reference} as no-show?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-stone">
              The booking will be cancelled. Process any applicable refund via the booking detail page.
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (optional)"
              rows={2}
              className="mt-3 w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoShowOpen(false)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={runNoShow}
                disabled={pending}
                className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {pending ? "Saving..." : "Confirm no-show"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
