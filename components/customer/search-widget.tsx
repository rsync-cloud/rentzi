"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const locations = ["Auckland", "Hamilton"];

function nzDateTimeToUtc(dateStr: string, timeStr: string): Date {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi] = timeStr.split(":").map(Number);
  const targetMs = Date.UTC(y, mo - 1, d, h, mi);

  const nzStr = new Date(targetMs).toLocaleString("sv-SE", {
    timeZone: "Pacific/Auckland",
  });
  const [nzDate, nzTime] = nzStr.split(" ");
  const [ny, nmo, nd] = nzDate.split("-").map(Number);
  const [nh, nmi] = nzTime.split(":").map(Number);
  const nzViewMs = Date.UTC(ny, nmo - 1, nd, nh, nmi);

  return new Date(targetMs - (nzViewMs - targetMs));
}

function formatNzNow(): string {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZoneName: "short",
  }).format(new Date());
}

function todayNz(): string {
  // Convert "now" to NZ wall clock for the date-picker min
  const now = new Date();
  const nzStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  // en-CA returns YYYY-MM-DD
  return nzStr;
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

export function SearchWidget({
  timeRange,
  maxBookingWindowDays,
  initialValues,
}: {
  timeRange: { min: string; max: string };
  maxBookingWindowDays: number;
  initialValues?: {
    pickupLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
    returnDate?: string;
    returnTime?: string;
  };
}) {
  const router = useRouter();
  const [pickupLocation, setPickupLocation] = useState(initialValues?.pickupLocation ?? "Auckland");
  const [pickupDate, setPickupDate] = useState(initialValues?.pickupDate ?? "");
  const [pickupTime, setPickupTime] = useState(initialValues?.pickupTime ?? "09:00");
  const [returnDate, setReturnDate] = useState(initialValues?.returnDate ?? "");
  const [returnTime, setReturnTime] = useState(initialValues?.returnTime ?? "09:00");
  const [error, setError] = useState<string | null>(null);
  const [minPickupDate, setMinPickupDate] = useState("");
  const [nzNow, setNzNow] = useState("");
  const [maxDate, setMaxDate] = useState("");

  useEffect(() => {
    setMinPickupDate(todayNz());
    setMaxDate(maxBookingDateNz(maxBookingWindowDays));
    setNzNow(formatNzNow());
    const id = setInterval(() => setNzNow(formatNzNow()), 60_000);
    return () => clearInterval(id);
  }, []);

  const minReturnDate = pickupDate || minPickupDate;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!pickupDate || !returnDate) {
      setError("Please select both pickup and return dates.");
      return;
    }

    // Validate full NZ datetime, not just date
    const pickupAt = nzDateTimeToUtc(pickupDate, pickupTime);
    const returnAt = nzDateTimeToUtc(returnDate, returnTime);
    const nowUtc = new Date();
    const buffer = new Date(nowUtc.getTime() + 15 * 60_000); // 15-min lead time

    if (pickupAt < buffer) {
      setError(
        "Pickup must be at least 15 minutes in the future (New Zealand time).",
      );
      return;
    }
    if (returnAt <= pickupAt) {
      setError("Return must be after pickup.");
      return;
    }

    // Time-range bounds (widget constraint, configurable)
    if (pickupTime < timeRange.min || pickupTime > timeRange.max) {
      setError(`Pickup time must be between ${timeRange.min} and ${timeRange.max} (NZ time).`);
      return;
    }
    if (returnTime < timeRange.min || returnTime > timeRange.max) {
      setError(`Return time must be between ${timeRange.min} and ${timeRange.max} (NZ time).`);
      return;
    }

    // Same-day check
    if (returnDate === pickupDate && returnTime <= pickupTime) {
      setError("Return time must be later than pickup time for same-day rentals.");
      return;
    }

    // Max booking window
    if (maxDate && pickupDate > maxDate) {
      setError(
        `Bookings can only be made up to ${maxBookingWindowDays} days ahead. Choose a pickup date before ${maxDate}.`,
      );
      return;
    }

    const params = new URLSearchParams({
      pickupLocation,
      pickupDate,
      pickupTime,
      returnDate,
      returnTime,
    });
    router.push(`/search?${params.toString()}`);
  }

  return (
    <form onSubmit={onSubmit} className="rounded-sm border border-fog bg-white p-4 md:p-5">
      <div className="mb-3 rounded-sm border border-sage/30 bg-sage/5 px-3 py-2 text-xs text-stone">
        <span className="font-medium text-ink">All times are New Zealand time.</span>
        {nzNow && (
          <>
            {" "}Now in NZ: <span className="price-mono text-ink">{nzNow}</span>
          </>
        )}
      </div>

      <div className="grid gap-3 md:flex md:items-end md:gap-3">
        <label className="md:min-w-[140px] md:flex-1">
          <span className="mb-1 block text-xs font-medium text-stone">
            Pickup location <span className="text-rust">*</span>
          </span>
          <select
            value={pickupLocation}
            onChange={(e) => setPickupLocation(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          >
            {locations.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>

        <label className="md:min-w-[160px] md:flex-1">
          <span className="mb-1 block text-xs font-medium text-stone">
            Pickup date (NZ) <span className="text-rust">*</span>
          </span>
          <input
            type="date"
            required
            min={minPickupDate || undefined}
            max={maxDate || undefined}
            value={pickupDate}
            onChange={(e) => {
              setPickupDate(e.target.value);
              if (returnDate && e.target.value > returnDate) setReturnDate("");
            }}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </label>

        <label className="md:min-w-[120px] md:flex-1">
          <span className="mb-1 block text-xs font-medium text-stone">
            Pickup time (NZ) <span className="text-rust">*</span>
          </span>
          <input
            type="time"
            required
            min={timeRange.min}
            max={timeRange.max}
            value={pickupTime}
            onChange={(e) => setPickupTime(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </label>

        <label className="md:min-w-[160px] md:flex-1">
          <span className="mb-1 block text-xs font-medium text-stone">
            Return date (NZ) <span className="text-rust">*</span>
          </span>
          <input
            type="date"
            required
            min={minReturnDate || undefined}
            max={maxDate || undefined}
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </label>

        <label className="md:min-w-[120px] md:flex-1">
          <span className="mb-1 block text-xs font-medium text-stone">
            Return time (NZ) <span className="text-rust">*</span>
          </span>
          <input
            type="time"
            required
            min={timeRange.min}
            max={timeRange.max}
            value={returnTime}
            onChange={(e) => setReturnTime(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </label>

        <button
          type="submit"
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white transition-colors duration-200 hover:bg-rust-dark md:min-w-[110px] md:shrink-0"
        >
          Search
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}
    </form>
  );
}
