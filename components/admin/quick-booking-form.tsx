"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createManualBooking } from "@/app/(admin)/admin/(shell)/bookings/new/actions";

type Vehicle = { id: string; rego: string; make: string; model: string; categoryName: string };
type Location = { id: string; name: string };

export function QuickBookingForm({
  vehicles,
  locations,
}: {
  vehicles: Vehicle[];
  locations: Location[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? "");
  const [pickupLocationId, setPickupLocationId] = useState(locations[0]?.id ?? "");
  const [returnLocationId, setReturnLocationId] = useState(locations[0]?.id ?? "");
  const [pickupDate, setPickupDate] = useState("");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnDate, setReturnDate] = useState("");
  const [returnTime, setReturnTime] = useState("09:00");
  const [notes, setNotes] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createManualBooking({
        customerName,
        customerEmail,
        customerPhone,
        vehicleId,
        pickupLocationId,
        returnLocationId,
        pickupDateIso: pickupDate,
        pickupTime,
        returnDateIso: returnDate,
        returnTime,
        notesInternal: notes,
      });
      if (!res.ok) { setError(res.error); return; }
      router.push(`/admin/bookings/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-sm border border-fog bg-white p-5">
      <p className="eyebrow">CUSTOMER</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <F label="Name *" value={customerName} onChange={setCustomerName} required />
        <F label="Phone *" value={customerPhone} onChange={setCustomerPhone} required />
        <F label="Email" value={customerEmail} onChange={setCustomerEmail} type="email" />
      </div>

      <p className="eyebrow pt-3">VEHICLE & DATES</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Vehicle *</span>
          <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.rego} - {v.make} {v.model} ({v.categoryName})</option>
            ))}
          </select>
        </label>
        <div />
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Pickup location *</span>
          <select value={pickupLocationId} onChange={(e) => setPickupLocationId(e.target.value)} required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone">Return location *</span>
          <select value={returnLocationId} onChange={(e) => setReturnLocationId(e.target.value)} required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <F label="Pickup date *" value={pickupDate} onChange={setPickupDate} type="date" required />
        <F label="Pickup time *" value={pickupTime} onChange={setPickupTime} type="time" required />
        <F label="Return date *" value={returnDate} onChange={setReturnDate} type="date" required />
        <F label="Return time *" value={returnTime} onChange={setReturnTime} type="time" required />
      </div>

      <p className="eyebrow pt-3">NOTES</p>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={3}
        placeholder="Internal notes (staff only)"
        className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
      />

      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}

      <button type="submit" disabled={pending}
        className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
        {pending ? "Creating..." : "Create booking"}
      </button>
      <p className="text-xs text-stone">
        Creates a Confirmed booking immediately. No payment collected here - use the booking detail page to record payment manually if needed.
      </p>
    </form>
  );
}

function F({ label, value, onChange, type = "text", required = false }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-stone">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required}
        className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
    </label>
  );
}
