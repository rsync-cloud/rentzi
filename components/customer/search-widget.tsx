"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const locations = ["Auckland", "Hamilton"];

export function SearchWidget() {
  const router = useRouter();
  const [pickupLocation, setPickupLocation] = useState("Auckland");
  const [pickupDate, setPickupDate] = useState("");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnDate, setReturnDate] = useState("");
  const [returnTime, setReturnTime] = useState("09:00");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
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
    <form
      onSubmit={onSubmit}
      className="grid gap-3 rounded-sm border border-fog bg-white p-4 md:grid-cols-12 md:items-end md:p-5"
    >
      <label className="md:col-span-3">
        <span className="mb-1 block text-xs font-medium text-stone">Pickup location</span>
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

      <label className="md:col-span-2">
        <span className="mb-1 block text-xs font-medium text-stone">Pickup date</span>
        <input
          type="date"
          required
          value={pickupDate}
          onChange={(e) => setPickupDate(e.target.value)}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </label>

      <label className="md:col-span-1">
        <span className="mb-1 block text-xs font-medium text-stone">Time</span>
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

      <label className="md:col-span-2">
        <span className="mb-1 block text-xs font-medium text-stone">Return date</span>
        <input
          type="date"
          required
          value={returnDate}
          onChange={(e) => setReturnDate(e.target.value)}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </label>

      <label className="md:col-span-1">
        <span className="mb-1 block text-xs font-medium text-stone">Time</span>
        <input
          type="time"
          required
          value={returnTime}
          onChange={(e) => setReturnTime(e.target.value)}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </label>

      <button
        type="submit"
        className="md:col-span-3 rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white transition-colors duration-200 hover:bg-rust-dark"
      >
        Search
      </button>
    </form>
  );
}
