"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createManualBooking,
  previewManualBookingPricing,
} from "@/app/(admin)/admin/(shell)/bookings/new/actions";
import { formatNZD } from "@/lib/format";

type Vehicle = {
  id: string;
  rego: string;
  make: string;
  model: string;
  categoryName: string;
  categorySlug: string;
  dailyRate: number;
  oneWayEligible: boolean;
};
type Location = { id: string; name: string };
type ExtraOption = {
  id: string;
  name: string;
  description: string | null;
  pricePerDay: number | null;
  flatPrice: number | null;
  applicableCategories: string[];
};

type PricingPreview = {
  days: number;
  dailyRate: number;
  baseAmount: number;
  lengthDiscount: number;
  extrasAmount: number;
  oneWayFee: number;
  outOfHoursFee: number;
  gstAmount: number;
  total: number;
  breakdown: { label: string; amount: number }[];
};

export function QuickBookingForm({
  vehicles,
  locations,
  extras,
}: {
  vehicles: Vehicle[];
  locations: Location[];
  extras: ExtraOption[];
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
  const [selectedExtras, setSelectedExtras] = useState<Record<string, number>>({});
  const [pricing, setPricing] = useState<PricingPreview | null>(null);
  const [pricingLoading, setPricingLoading] = useState(false);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) ?? vehicles[0],
    [vehicles, vehicleId],
  );

  const availableExtras = useMemo(() => {
    if (!selectedVehicle) return extras;
    return extras.filter(
      (e) =>
        e.applicableCategories.length === 0 ||
        e.applicableCategories.includes(selectedVehicle.categorySlug),
    );
  }, [extras, selectedVehicle]);

  const activeExtrasPayload = useMemo(
    () =>
      Object.entries(selectedExtras)
        .filter(([, qty]) => qty > 0)
        .map(([extraId, quantity]) => ({ extraId, quantity })),
    [selectedExtras],
  );

  useEffect(() => {
    if (!vehicleId || !pickupLocationId || !returnLocationId || !pickupDate || !returnDate) {
      setPricing(null);
      return;
    }
    let cancelled = false;
    setPricingLoading(true);
    previewManualBookingPricing({
      vehicleId,
      pickupLocationId,
      returnLocationId,
      pickupDateIso: pickupDate,
      pickupTime,
      returnDateIso: returnDate,
      returnTime,
      extras: activeExtrasPayload,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setPricing(res);
        } else {
          setPricing(null);
        }
      })
      .finally(() => {
        if (!cancelled) setPricingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    vehicleId,
    pickupLocationId,
    returnLocationId,
    pickupDate,
    pickupTime,
    returnDate,
    returnTime,
    activeExtrasPayload,
  ]);

  function toggleExtra(extraId: string, checked: boolean) {
    setSelectedExtras((prev) => {
      const next = { ...prev };
      if (checked) {
        next[extraId] = next[extraId] && next[extraId] > 0 ? next[extraId] : 1;
      } else {
        delete next[extraId];
      }
      return next;
    });
  }

  function updateExtraQty(extraId: string, qty: number) {
    setSelectedExtras((prev) => {
      const next = { ...prev };
      if (qty <= 0) {
        delete next[extraId];
      } else {
        next[extraId] = qty;
      }
      return next;
    });
  }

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
        extras: activeExtrasPayload,
        notesInternal: notes,
      });
      if (!res.ok) { setError(res.error); return; }
      router.push(`/admin/bookings/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-sm border border-fog bg-white p-5">
      <p className="eyebrow">CUSTOMER</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <F label="Name *" value={customerName} onChange={setCustomerName} required />
        <F label="Phone *" value={customerPhone} onChange={setCustomerPhone} required />
        <F label="Email" value={customerEmail} onChange={setCustomerEmail} type="email" />
      </div>

      <p className="eyebrow pt-3">VEHICLE & DATES</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-stone">Vehicle *</span>
          <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.rego} - {v.make} {v.model} ({v.categoryName}) — {formatNZD(v.dailyRate)}/day
              </option>
            ))}
          </select>
        </label>

        {selectedVehicle && (
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-fog bg-bone/70 px-3.5 py-2.5 text-xs">
            <div>
              <span className="font-medium text-ink">
                {selectedVehicle.make} {selectedVehicle.model}
              </span>
              <span className="ml-2 text-stone">({selectedVehicle.categoryName})</span>
            </div>
            <div className="price-mono text-sm font-semibold text-ink">
              {formatNZD(selectedVehicle.dailyRate)} <span className="text-xs font-normal text-stone">/ day</span>
            </div>
          </div>
        )}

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

      {availableExtras.length > 0 && (
        <div className="space-y-2 pt-3">
          <p className="eyebrow">ADD-ONS & EXTRAS</p>
          <div className="divide-y divide-fog rounded-sm border border-fog bg-bone/40">
            {availableExtras.map((extra) => {
              const qty = selectedExtras[extra.id] ?? 0;
              const checked = qty > 0;
              const rateLabel = extra.flatPrice
                ? `${formatNZD(extra.flatPrice)} flat`
                : `${formatNZD(extra.pricePerDay ?? 0)} / day`;
              return (
                <div
                  key={extra.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                >
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => toggleExtra(extra.id, e.target.checked)}
                      className="mt-0.5 rounded-xs border-stone"
                    />
                    <span>
                      <span className="font-medium text-ink">{extra.name}</span>
                      <span className="ml-2 price-mono text-xs text-stone">({rateLabel})</span>
                      {extra.description && (
                        <span className="block text-xs text-stone">{extra.description}</span>
                      )}
                    </span>
                  </label>
                  {checked && (
                    <label className="flex items-center gap-1.5 text-xs text-stone">
                      <span>Qty</span>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={qty}
                        onChange={(e) => updateExtraQty(extra.id, parseInt(e.target.value || "1", 10))}
                        className="w-16 rounded-sm border border-fog bg-white px-2 py-1 text-right price-mono text-xs text-ink"
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2 rounded-sm border border-fog bg-bone/60 p-4 pt-3">
        <div className="flex items-center justify-between">
          <p className="eyebrow">AUTO-CALCULATED RATE SUMMARY</p>
          {pricingLoading && <span className="text-xs text-stone">Calculating…</span>}
        </div>
        {!pricing ? (
          <p className="text-xs text-stone">
            Daily rate: <span className="price-mono font-medium text-ink">{selectedVehicle ? formatNZD(selectedVehicle.dailyRate) : "-"}</span>. Select pickup and return dates to auto-calculate total.
          </p>
        ) : (
          <div className="space-y-1.5 text-sm">
            {pricing.breakdown.map((line, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <span className="text-stone">{line.label}</span>
                <span className={`price-mono ${line.amount < 0 ? "text-success" : "text-ink"}`}>
                  {line.amount < 0 ? `-${formatNZD(Math.abs(line.amount))}` : formatNZD(line.amount)}
                </span>
              </div>
            ))}
            <div className="mt-2 flex items-center justify-between border-t border-fog pt-2 font-medium text-ink">
              <span>Total ({pricing.days} day{pricing.days === 1 ? "" : "s"})</span>
              <span className="price-mono text-base font-semibold text-rust">{formatNZD(pricing.total)}</span>
            </div>
            <p className="text-[11px] text-stone">Includes GST ({formatNZD(pricing.gstAmount)}).</p>
          </div>
        )}
      </div>

      <p className="eyebrow pt-2">NOTES</p>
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
        {pending ? "Creating..." : pricing ? `Create booking (${formatNZD(pricing.total)})` : "Create booking"}
      </button>
      <p className="text-xs text-stone">
        Creates a Confirmed booking immediately with calculated rates and selected add-ons. Record payment manually on the booking detail page if needed.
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
