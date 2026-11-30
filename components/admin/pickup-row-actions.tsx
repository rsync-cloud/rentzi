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
      if (!res.ok) { setError(res.error); return; }
      setNoShowOpen(false);
      setReason("");
      router.refresh();
    });
  }

  if (!canWrite) return <span className="text-xs text-stone">Read-only</span>;

  const canCheckIn = mode === "pickup" && booking.status === "Confirmed";
  const canCheckOut = mode === "return" && (booking.status === "Hired" || booking.status === "Overdue");

  return (
    <div>
      <div className="flex gap-2">
        {canCheckIn && (
          <>
            <button
              onClick={() => setModalOpen(true)}
              className="rounded-sm bg-success px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Check in
            </button>
            <button
              onClick={() => setNoShowOpen(true)}
              className="rounded-sm border border-error px-3 py-1.5 text-xs font-medium text-error hover:bg-error hover:text-white"
            >
              No-show
            </button>
          </>
        )}
        {canCheckOut && (
          <button
            onClick={() => setModalOpen(true)}
            className="rounded-sm bg-rust px-3 py-1.5 text-xs font-medium text-white hover:bg-rust-dark"
          >
            Check out
          </button>
        )}
        {!canCheckIn && !canCheckOut && <span className="text-xs text-stone">-</span>}
      </div>

      {error && <p className="mt-1 text-[10px] text-error">{error}</p>}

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-sm rounded-sm border border-fog bg-white p-5 shadow-xl">
            <h3 className="font-display text-base font-semibold text-ink">Mark no-show?</h3>
            <p className="mt-1 text-xs text-stone">
              Booking will be cancelled. Refund per policy - staff can process via the booking detail page if applicable.
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (optional)"
              rows={2}
              className="mt-3 w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                onClick={() => setNoShowOpen(false)}
                disabled={pending}
                className="rounded-sm border border-ink px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={runNoShow}
                disabled={pending}
                className="rounded-sm bg-error px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
              >
                {pending ? "…" : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
