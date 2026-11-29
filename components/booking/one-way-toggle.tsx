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

  // Not available: no second location configured, or vehicle not eligible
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
        setChecked(!next); // revert visual state
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="rounded-sm border border-fog bg-white p-4">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={pending}
          className="mt-0.5 h-4 w-4"
        />
        <div className="flex-1">
          <p className="text-sm font-medium text-ink">
            Return to {otherLocationName}
          </p>
        </div>
      </label>
      {error && (
        <p className="mt-2 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
