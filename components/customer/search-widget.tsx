"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DatePicker } from "@/components/customer/date-picker";
import { TimePicker } from "@/components/customer/time-picker";

const locations = ["Auckland", "Hamilton"] as const;

function weatherLabel(code: number): { text: string; icon: string } {
  if (code === 0) return { text: "Clear", icon: "☀️" };
  if (code <= 3) return { text: "Partly cloudy", icon: "⛅" };
  if (code === 45 || code === 48) return { text: "Foggy", icon: "🌫️" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { text: "Rain", icon: "🌧️" };
  }
  if (code >= 71 && code <= 77) return { text: "Snow", icon: "❄️" };
  if (code >= 95) return { text: "Storms", icon: "⛈️" };
  return { text: "Mild", icon: "🌤️" };
}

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

function formatLocalNow(): string {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function todayNz(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function maxBookingDateNz(days: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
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
  elevated = false,
}: {
  timeRange: { min: string; max: string };
  maxBookingWindowDays: number;
  elevated?: boolean;
  initialValues?: {
    pickupLocation?: string;
    returnLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
    returnDate?: string;
    returnTime?: string;
  };
}) {
  const router = useRouter();
  const [pickupLocation, setPickupLocation] = useState(initialValues?.pickupLocation ?? "Auckland");
  useEffect(() => {
    if (initialValues?.pickupLocation) {
      setPickupLocation(initialValues.pickupLocation);
    }
  }, [initialValues?.pickupLocation]);
  const [pickupDate, setPickupDate] = useState(initialValues?.pickupDate ?? "");
  const [pickupTime, setPickupTime] = useState(initialValues?.pickupTime ?? "09:00");
  const [returnDate, setReturnDate] = useState(initialValues?.returnDate ?? "");
  const [returnTime, setReturnTime] = useState(initialValues?.returnTime ?? "09:00");
  const [error, setError] = useState<string | null>(null);
  const [minPickupDate, setMinPickupDate] = useState("");
  const [clockText, setClockText] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [weather, setWeather] = useState<Record<string, { temp: number; code: number }>>({});

  useEffect(() => {
    setMinPickupDate(todayNz());
    setMaxDate(maxBookingDateNz(maxBookingWindowDays));
    setClockText(formatLocalNow());
    const id = setInterval(() => setClockText(formatLocalNow()), 60_000);
    return () => clearInterval(id);
  }, [maxBookingWindowDays]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/weather")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: Record<string, { temp: number; code: number }> | null) => {
        if (!cancelled && data && typeof data === "object") {
          setWeather(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const minReturnDate = pickupDate || minPickupDate;
  const oppositeLocation = pickupLocation === "Hamilton" ? "Auckland" : "Hamilton";
  const cityWeather = weather[pickupLocation];
  const wInfo = cityWeather ? weatherLabel(cityWeather.code) : null;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!pickupDate || !returnDate) {
      setError("Please select both pickup and return dates.");
      return;
    }

    const pickupAt = nzDateTimeToUtc(pickupDate, pickupTime);
    const returnAt = nzDateTimeToUtc(returnDate, returnTime);
    const nowUtc = new Date();
    const buffer = new Date(nowUtc.getTime() + 15 * 60_000);

    if (pickupAt < buffer) {
      setError("Pickup must be at least 15 minutes in the future.");
      return;
    }
    if (returnAt <= pickupAt) {
      setError("Return must be after pickup.");
      return;
    }

    if (pickupTime < timeRange.min || pickupTime > timeRange.max) {
      setError(`Pickup time must be between ${timeRange.min} and ${timeRange.max}.`);
      return;
    }
    if (returnTime < timeRange.min || returnTime > timeRange.max) {
      setError(`Return time must be between ${timeRange.min} and ${timeRange.max}.`);
      return;
    }

    if (returnDate === pickupDate && returnTime <= pickupTime) {
      setError("Return time must be later than pickup time for same-day rentals.");
      return;
    }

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
    <form
      onSubmit={onSubmit}
      className={
        elevated
          ? "glass-dock relative z-30 rounded-2xl border border-fog/90 p-5 md:p-6"
          : "relative z-30 rounded-xl border border-fog bg-white p-4 shadow-sm md:p-5"
      }
    >
      {/* Top Status Bar: Live Date/Time + City Weather + Dynamic Opposite-City One-Way Note */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-fog/70 pb-3 text-xs text-stone">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-block h-2 w-2 rounded-full bg-bush" aria-hidden="true" />
          {clockText && (
            <span className="price-mono font-medium text-ink">{clockText}</span>
          )}
          {cityWeather && wInfo && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-fog bg-bone px-2.5 py-0.5 text-[11px] font-medium text-ink">
              <span aria-hidden="true">{wInfo.icon}</span>
              <span>{pickupLocation}</span>
              <span className="price-mono font-semibold text-bush">{cityWeather.temp}&deg;C</span>
              <span className="text-stone">- {wInfo.text}</span>
            </span>
          )}
        </div>
        <span className="text-[11px] font-medium text-stone">
          Return vehicle at <strong className="text-ink">{oppositeLocation}</strong> for{" "}
          <span className="price-mono font-semibold text-rust">$75</span>
        </span>
      </div>

      <div className="grid gap-3.5 md:flex md:items-end md:gap-3">
        {/* Interactive Auckland / Hamilton Switch */}
        <div className="w-full md:w-[215px] md:shrink-0">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Pickup location <span className="text-rust">*</span>
          </span>
          <div
            role="radiogroup"
            aria-label="Pickup location"
            className="grid h-[42px] grid-cols-2 items-stretch gap-1 overflow-hidden rounded-lg border border-fog bg-bone p-0.5"
          >
            {locations.map((loc) => {
              const selected = pickupLocation === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPickupLocation(loc)}
                  className={`flex h-full w-full items-center justify-center gap-1.5 rounded-[6px] px-2.5 text-xs font-semibold leading-none transition-all ${
                    selected
                      ? "bg-bush text-bone shadow-2xs"
                      : "text-stone hover:text-ink"
                  }`}
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M9.69 18.933l.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 00.281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 103 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 002.273 1.765 11.842 11.842 0 00.976.544l.062.029.018.008.006.003zM10 11.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>{loc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="md:min-w-[165px] md:flex-1">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Pickup date <span className="text-rust">*</span>
          </span>
          <DatePicker
            value={pickupDate}
            onChange={(v) => {
              setPickupDate(v);
              if (returnDate && v > returnDate) setReturnDate("");
            }}
            min={minPickupDate || undefined}
            max={maxDate || undefined}
            ariaLabel="Pickup date"
            mode="pickup"
          />
        </label>

        <label className="md:min-w-[130px] md:flex-1">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Pickup time <span className="text-rust">*</span>
          </span>
          <TimePicker
            value={pickupTime}
            onChange={setPickupTime}
            min={timeRange.min}
            max={timeRange.max}
            ariaLabel="Pickup time"
          />
        </label>

        <label className="md:min-w-[165px] md:flex-1">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Return date <span className="text-rust">*</span>
          </span>
          <DatePicker
            value={returnDate}
            onChange={setReturnDate}
            min={minReturnDate || undefined}
            max={maxDate || undefined}
            ariaLabel="Return date"
            fallbackViewIso={pickupDate || minPickupDate}
            rangeStartIso={pickupDate || undefined}
            mode="return"
            align="right"
          />
        </label>

        <label className="md:min-w-[130px] md:flex-1">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Return time <span className="text-rust">*</span>
          </span>
          <TimePicker
            value={returnTime}
            onChange={setReturnTime}
            min={timeRange.min}
            max={timeRange.max}
            ariaLabel="Return time"
            align="right"
          />
        </label>

        <button
          type="submit"
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-rust px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-rust-dark hover:shadow md:min-w-[125px] md:shrink-0"
        >
          <span>Search</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 13.5L17 17m-2.5-8a5.5 5.5 0 11-11 0 5.5 5.5 0 0111 0z" />
          </svg>
        </button>
      </div>

      {error && (
        <p className="mt-3.5 rounded-lg border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error">
          {error}
        </p>
      )}
    </form>
  );
}
