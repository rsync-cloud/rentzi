"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const locations = ["Auckland", "Hamilton"];

// Browser-local date in YYYY-MM-DD. Server-side validation (Phase 5) will
// reject bookings whose NZ pickup time has already passed, so a customer
// in a timezone ahead of NZ cannot slip through.
function todayLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function SearchWidget() {
  const router = useRouter();
  const [pickupLocation, setPickupLocation] = useState("Auckland");
  const [pickupDate, setPickupDate] = useState("");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnDate, setReturnDate] = useState("");
  const [returnTime, setReturnTime] = useState("09:00");
  const [error, setError] = useState<string | null>(null);

  const minPickup = useMemo(() => todayLocal(), []);
  const minReturn = pickupDate || minPickup;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!pickupDate || !returnDate) {
      setError("Please select both pickup and return dates.");
      return;
    }
    if (pickupDate < minPickup) {
      setError("Pickup date can't be in the past.");
      return;
    }
    if (returnDate < pickupDate) {
      setError("Return date must be on or after the pickup date.");
      return;
    }
    if (returnDate === pickupDate && returnTime <= pickupTime) {
      setError("Return time must be later than pickup time for same-day rentals.");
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
    <form className="rounded-sm border border-fog bg-white p-4 md:p-5">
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
            {locations.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </label>

        <label className="md:min-w-[160px] md:flex-1">
          <span className="mb-1 block text-xs font-medium text-stone">
            Pickup date <span className="text-rust">*</span>
          </span>
          <input
            type="date"
            required
            min={minPickup}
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
            Pickup time <span className="text-rust">*</span>
          </span>
          <input
            type="time"
            required
            min="07:00"
            max="21:00"
            value={pickupTime}
            onChange={(e) => setPickupTime(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </label>

        <label className="md:min-w-[160px] md:flex-1">
          <span className="mb-1 block text-xs font-medium text-stone">
            Return date <span className="text-rust">*</span>
          </span>
          <input
            type="date"
            required
            min={minReturn}
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
        </label>

        <label className="md:min-w-[120px] md:flex-1">
          <span className="mb-1 block text-xs font-medium text-stone">
            Return time <span className="text-rust">*</span>
          </span>
          <input
            type="time"
            required
            min="07:00"
            max="21:00"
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
