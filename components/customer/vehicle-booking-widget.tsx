"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { DatePicker } from "@/components/customer/date-picker";
import { TimePicker } from "@/components/customer/time-picker";
import { formatNZD } from "@/lib/format";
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

function addDaysNz(days: number): string {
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

function estimateDays(
  pickupDate: string,
  pickupTime: string,
  returnDate: string,
  returnTime: string,
): number | null {
  if (!pickupDate || !returnDate || !pickupTime || !returnTime) return null;
  const [py, pm, pd] = pickupDate.split("-").map(Number);
  const [ph, pmin] = pickupTime.split(":").map(Number);
  const [ry, rm, rd] = returnDate.split("-").map(Number);
  const [rh, rmin] = returnTime.split(":").map(Number);
  const start = Date.UTC(py, pm - 1, pd, ph, pmin);
  const end = Date.UTC(ry, rm - 1, rd, rh, rmin);
  const diffMs = end - start;
  if (diffMs <= 0) return null;
  return Math.max(1, Math.ceil(diffMs / 86_400_000));
}

export function VehicleBookingWidget({
  vehicleId,
  vehicleLocationName,
  dailyRateCents,
  oneWayEligible = true,
  oneWayFeeCents = 7500,
  timeRange,
  maxBookingWindowDays,
  initialValues,
}: {
  vehicleId: string;
  vehicleLocationName: string;
  dailyRateCents: number;
  oneWayEligible?: boolean;
  oneWayFeeCents?: number;
  timeRange: { min: string; max: string };
  maxBookingWindowDays: number;
  initialValues?: {
    returnLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
    returnDate?: string;
    returnTime?: string;
  };
}) {
  const router = useRouter();
  const { enabled: funEnabled } = useFunMode();
  const oppositeBranch =
    vehicleLocationName === "Hamilton" ? "Auckland" : "Hamilton";

  const [returnLocationName, setReturnLocationName] = useState(
    initialValues?.returnLocation === "Auckland" || initialValues?.returnLocation === "Hamilton"
      ? initialValues.returnLocation
      : vehicleLocationName,
  );
  const [pickupDate, setPickupDate] = useState(initialValues?.pickupDate ?? "");
  const [pickupTime, setPickupTime] = useState(initialValues?.pickupTime ?? "09:00");
  const [returnDate, setReturnDate] = useState(initialValues?.returnDate ?? "");
  const [returnTime, setReturnTime] = useState(initialValues?.returnTime ?? "09:00");
  const [minDate, setMinDate] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMinDate(todayNz());
    setMaxDate(addDaysNz(maxBookingWindowDays));
    setPickupDate(initialValues?.pickupDate || addDaysNz(1));
    setReturnDate(initialValues?.returnDate || addDaysNz(4));
    if (initialValues?.pickupTime) setPickupTime(initialValues.pickupTime);
    if (initialValues?.returnTime) setReturnTime(initialValues.returnTime);
    if (
      initialValues?.returnLocation === "Auckland" ||
      initialValues?.returnLocation === "Hamilton"
    ) {
      setReturnLocationName(initialValues.returnLocation);
    }
  }, [
    maxBookingWindowDays,
    initialValues?.pickupDate,
    initialValues?.returnDate,
    initialValues?.pickupTime,
    initialValues?.returnTime,
    initialValues?.returnLocation,
  ]);

  const minReturnDate = pickupDate || minDate;
  const isOneWay = returnLocationName !== vehicleLocationName;

  const estimatedDays = useMemo(
    () => estimateDays(pickupDate, pickupTime, returnDate, returnTime),
    [pickupDate, pickupTime, returnDate, returnTime],
  );

  const estimatedTotal = useMemo(() => {
    if (!estimatedDays) return null;
    const base = estimatedDays * dailyRateCents;
    return base + (isOneWay ? oneWayFeeCents : 0);
  }, [estimatedDays, dailyRateCents, isOneWay, oneWayFeeCents]);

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
    if (pickupTime < "00:00" || pickupTime > "23:45") {
      setError("Pickup time must be between 12:00 AM and 11:45 PM NZ time.");
      return;
    }
    if (returnTime < "00:00" || returnTime > "23:45") {
      setError("Return time must be between 12:00 AM and 11:45 PM NZ time.");
      return;
    }

    setPending(true);
    if (funEnabled) playBookingStart();
    const params = new URLSearchParams({
      vehicleId,
      pickupLocationName: vehicleLocationName,
      returnLocationName,
      pickupDate,
      pickupTime,
      returnDate,
      returnTime,
    });
    router.push(`/booking/new?${params.toString()}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3.5">
      {/* Pickup & Return Branch Selector */}
      <div className="rounded-xl border border-fog bg-bone/70 p-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-stone">Pickup branch</span>
          <span className="font-semibold text-ink">📍 {vehicleLocationName}</span>
        </div>

        {oneWayEligible ? (
          <div className="mt-2.5 border-t border-fog/80 pt-2.5">
            <span className="mb-1.5 block text-[11px] font-medium text-stone">
              Return branch
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-fog bg-white p-1">
              <button
                type="button"
                onClick={() => setReturnLocationName(vehicleLocationName)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                  !isOneWay
                    ? "bg-bush text-bone"
                    : "text-stone hover:text-ink"
                }`}
              >
                {vehicleLocationName} (Free)
              </button>
              <button
                type="button"
                onClick={() => setReturnLocationName(oppositeBranch)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                  isOneWay
                    ? "bg-rust text-white"
                    : "text-stone hover:text-ink"
                }`}
              >
                {oppositeBranch} (+{formatNZD(oneWayFeeCents)})
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-1.5 flex items-center justify-between border-t border-fog/80 pt-1.5">
            <span className="text-stone">Return branch</span>
            <span className="font-medium text-ink">{vehicleLocationName}</span>
          </div>
        )}
      </div>

      {/* Pickup Date & Time */}
      <div className="grid grid-cols-[1.2fr_1fr] gap-2">
        <div>
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Pickup date
          </span>
          <DatePicker
            value={pickupDate}
            onChange={(v) => {
              setPickupDate(v);
              if (returnDate && v > returnDate) setReturnDate("");
            }}
            min={minDate || undefined}
            max={maxDate || undefined}
            ariaLabel="Pickup date"
            mode="pickup"
          />
        </div>
        <div>
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Time
          </span>
          <TimePicker
            value={pickupTime}
            onChange={setPickupTime}
            min="00:00"
            max="23:45"
            ariaLabel="Pickup time"
            align="right"
          />
        </div>
      </div>

      {/* Return Date & Time */}
      <div className="grid grid-cols-[1.2fr_1fr] gap-2">
        <div>
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Return date
          </span>
          <DatePicker
            value={returnDate}
            onChange={setReturnDate}
            min={minReturnDate || undefined}
            max={maxDate || undefined}
            ariaLabel="Return date"
            fallbackViewIso={pickupDate || minDate}
            rangeStartIso={pickupDate || undefined}
            mode="return"
          />
        </div>
        <div>
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Time
          </span>
          <TimePicker
            value={returnTime}
            onChange={setReturnTime}
            min="00:00"
            max="23:45"
            ariaLabel="Return time"
            align="right"
          />
        </div>
      </div>

      {/* Live Estimated Total */}
      {estimatedDays !== null && estimatedTotal !== null && (
        <div className="rounded-xl border border-fog bg-bone/80 p-3 text-xs">
          <div className="flex items-center justify-between text-stone">
            <span className="price-mono">
              {formatNZD(dailyRateCents)} &times; {estimatedDays}{" "}
              {estimatedDays === 1 ? "day" : "days"}
            </span>
            <span className="price-mono font-medium text-ink">
              {formatNZD(estimatedDays * dailyRateCents)}
            </span>
          </div>
          {isOneWay && (
            <div className="mt-1 flex items-center justify-between text-stone">
              <span>One-way transfer ({oppositeBranch})</span>
              <span className="price-mono font-medium text-ink">
                {formatNZD(oneWayFeeCents)}
              </span>
            </div>
          )}
          <div className="mt-2 flex items-baseline justify-between border-t border-fog pt-2">
            <span className="font-semibold text-ink">Estimated total</span>
            <span className="price-mono text-base font-semibold text-rust">
              {formatNZD(estimatedTotal)} NZD
            </span>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-xs font-medium text-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-rust px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Checking availability..." : "Book this car"}
      </button>
    </form>
  );
}
