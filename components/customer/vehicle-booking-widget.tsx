"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFunMode } from "@/lib/fun/fun-preference";
import { playBookingStart } from "@/lib/fun/sounds";

function todayNz(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function maxBookingDateNz(days: number): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parseInt(parts.find((p) => p.type === "year")!.value, 10);
  const m = parseInt(parts.find((p) => p.type === "month")!.value, 10);
  const d = parseInt(parts.find((p) => p.type === "day")!.value, 10);
  const target = new Date(Date.UTC(y, m - 1, d));
  target.setUTCDate(target.getUTCDate() + days);
  return target.toISOString().slice(0, 10);
}

function defaultPickupDateNz(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parseInt(parts.find((p) => p.type === "year")!.value, 10);
  const m = parseInt(parts.find((p) => p.type === "month")!.value, 10);
  const d = parseInt(parts.find((p) => p.type === "day")!.value, 10);
  const target = new Date(Date.UTC(y, m - 1, d));
  target.setUTCDate(target.getUTCDate() + 1);
  return target.toISOString().slice(0, 10);
}

function defaultReturnDateNz(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parseInt(parts.find((p) => p.type === "year")!.value, 10);
  const m = parseInt(parts.find((p) => p.type === "month")!.value, 10);
  const d = parseInt(parts.find((p) => p.type === "day")!.value, 10);
  const target = new Date(Date.UTC(y, m - 1, d));
  target.setUTCDate(target.getUTCDate() + 4);
  return target.toISOString().slice(0, 10);
}

export function VehicleBookingWidget({
  vehicleId,
  vehicleLocationName,
  timeRange,
  maxBookingWindowDays,
}: {
  vehicleId: string;
  vehicleLocationName: string;
  timeRange: { min: string; max: string };
  maxBookingWindowDays: number;
}) {
  const router = useRouter();
  const { enabled: funEnabled } = useFunMode();
  const [pickupDate, setPickupDate] = useState("");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnDate, setReturnDate] = useState("");
  const [returnTime, setReturnTime] = useState("09:00");
  const [minDate, setMinDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMinDate(todayNz());
    setMaxDate(maxBookingDateNz(maxBookingWindowDays));
    setPickupDate(defaultPickupDateNz());
    setReturnDate(defaultReturnDateNz());
  }, [maxBookingWindowDays]);

  const minReturnDate = pickupDate || minDate;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!pickupDate || !returnDate) {
      setError("Please select both pickup and return dates.");
      return;
    }
    if (returnDate < pickupDate) {
      setError("Return date must be on or after pickup date.");
      return;
    }
    if (returnDate === pickupDate && returnTime <= pickupTime) {
      setError("Return time must be later than pickup time for same-day rentals.");
      return;
    }
    if (pickupTime < timeRange.min || pickupTime > timeRange.max) {
      setError(`Pickup time must be between ${timeRange.min} and ${timeRange.max} NZ time.`);
      return;
    }
    if (returnTime < timeRange.min || returnTime > timeRange.max) {
      setError(`Return time must be between ${timeRange.min} and ${timeRange.max} NZ time.`);
      return;
    }

    setPending(true);
    if (funEnabled) playBookingStart();
    const params = new URLSearchParams({
      vehicleId,
      pickupLocationName: vehicleLocationName,
      returnLocationName: vehicleLocationName,
      pickupDate,
      pickupTime,
      returnDate,
      returnTime,
    });
    router.push(`/booking/new?${params.toString()}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <p className="text-xs text-stone">
        Pickup &amp; return at <span className="text-ink font-medium">{vehicleLocationName}</span>
      </p>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="vbw-pickup-date" className="mb-1 block text-[11px] font-medium text-stone">
            Pickup date
          </label>
          <input
            id="vbw-pickup-date"
            type="date"
            required
            min={minDate || undefined}
            max={maxDate || undefined}
            value={pickupDate}
            onChange={(e) => {
              setPickupDate(e.target.value);
              if (returnDate && e.target.value > returnDate) setReturnDate("");
            }}
            className="w-full rounded-sm border border-fog bg-bone px-2 py-1.5 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </div>
        <div>
          <label htmlFor="vbw-pickup-time" className="mb-1 block text-[11px] font-medium text-stone">
            Time
          </label>
          <input
            id="vbw-pickup-time"
            type="time"
            required
            min={timeRange.min}
            max={timeRange.max}
            value={pickupTime}
            onChange={(e) => setPickupTime(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-2 py-1.5 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="vbw-return-date" className="mb-1 block text-[11px] font-medium text-stone">
            Return date
          </label>
          <input
            id="vbw-return-date"
            type="date"
            required
            min={minReturnDate || undefined}
            max={maxDate || undefined}
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-2 py-1.5 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </div>
        <div>
          <label htmlFor="vbw-return-time" className="mb-1 block text-[11px] font-medium text-stone">
            Time
          </label>
          <input
            id="vbw-return-time"
            type="time"
            required
            min={timeRange.min}
            max={timeRange.max}
            value={returnTime}
            onChange={(e) => setReturnTime(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-2 py-1.5 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-2 py-1.5 text-[11px] text-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-sm bg-rust px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Checking…" : "Book this car"}
      </button>
    </form>
  );
}
