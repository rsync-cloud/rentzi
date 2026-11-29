"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateReturnLocation } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

export function OneWayToggle({
  bookingId,
  pickupLocationName,
  otherLocationName,
  isOneWay,
  feeCents,
  vehicleOneWayEligible,
}: {
  bookingId: string;
  pickupLocationName: string;
  otherLocationName: string | null;
  isOneWay: boolean;
  feeCents: number;
  vehicleOneWayEligible: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [checked, setChecked] = useState(isOneWay);

  if (!otherLocationName || !vehicleOneWayEligible) {
    return null;
  }

  function onChange(next: boolean) {
    setChecked(next);
    setError(null);
    startTransition(async () => {
      const res = await updateReturnLocation(bookingId, next);
      if (!res.ok) {
        setError(res.error);
        setChecked(!next);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="rounded-xl border border-fog bg-bone/50 p-4">
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            disabled={pending}
            className="mt-0.5 h-4 w-4 accent-rust"
          />
          <span>
            <span className="block text-sm font-semibold text-ink">
              Return to {otherLocationName}
            </span>
            <span className="block text-xs text-stone">
              Pick up in {pickupLocationName}, drop off in {otherLocationName}
            </span>
          </span>
        </span>
        <span className="price-mono shrink-0 rounded-full border border-fog bg-white px-2.5 py-1 text-xs font-semibold text-ink">
          +{formatNZD(feeCents)}
        </span>
      </label>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-xl border border-rust/30 bg-rust/10 px-3.5 py-2 text-xs font-medium text-rust-dark"
        >
          <span aria-hidden="true">✨</span>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
