"use client";

import { useEffect, useRef, useState } from "react";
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

function offsetDateNz(offsetDays: number): string {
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
  target.setUTCDate(target.getUTCDate() + offsetDays);
  return target.toISOString().slice(0, 10);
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
  return offsetDateNz(days);
}

function LocationDropdown({
  label,
  ariaLabel,
  value,
  onChange,
  accentClass = "text-ink",
}: {
  label: string;
  ariaLabel: string;
  value: string;
  onChange: (val: string) => void;
  accentClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative w-full min-w-0">
      <span className={`mb-1.5 block text-[11px] font-bold uppercase tracking-wider ${accentClass}`}>
        {label} <span className="text-rust">*</span>
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-rust/30 ${
          open
            ? "border-ink bg-white shadow-xs"
            : "border-fog bg-bone hover:border-stone/70"
        }`}
      >
        <span className="inline-flex items-center gap-2 font-semibold text-ink">
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-rust" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M9.69 18.933l.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 00.281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 103 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 002.273 1.765 11.842 11.842 0 00.976.544l.062.029.018.008.006.003zM10 11.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z"
              clipRule="evenodd"
            />
          </svg>
          <span>{value}</span>
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`h-4 w-4 shrink-0 text-stone transition-transform ${
            open ? "rotate-180 text-ink" : ""
          }`}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute top-full left-0 z-50 mt-1.5 w-full overflow-hidden rounded-xl border border-fog bg-white p-1.5 shadow-xl"
        >
          {locations.map((loc) => {
            const selected = value === loc;
            return (
              <li key={loc}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(loc);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    selected
                      ? "bg-ink text-white"
                      : "text-ink hover:bg-bone"
                  }`}
                >
                  <span>{loc}</span>
                  {selected && <span aria-hidden="true">&#10003;</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function SearchWidget({
  timeRange,
  maxBookingWindowDays,
  initialValues,
  elevated = false,
  heroMode = false,
}: {
  timeRange: { min: string; max: string };
  maxBookingWindowDays: number;
  elevated?: boolean;
  heroMode?: boolean;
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
  const [returnLocation, setReturnLocation] = useState(
    initialValues?.returnLocation ?? initialValues?.pickupLocation ?? "Auckland",
  );

  useEffect(() => {
    if (initialValues?.pickupLocation) {
      setPickupLocation(initialValues.pickupLocation);
    }
  }, [initialValues?.pickupLocation]);

  useEffect(() => {
    if (initialValues?.returnLocation) {
      setReturnLocation(initialValues.returnLocation);
    }
  }, [initialValues?.returnLocation]);

  const [pickupDate, setPickupDate] = useState(() => initialValues?.pickupDate ?? offsetDateNz(1));
  const [pickupTime, setPickupTime] = useState(initialValues?.pickupTime ?? "09:00");
  const [returnDate, setReturnDate] = useState(() => initialValues?.returnDate ?? offsetDateNz(2));
  const [returnTime, setReturnTime] = useState(initialValues?.returnTime ?? "09:00");
  const [error, setError] = useState<string | null>(null);
  const [minPickupDate, setMinPickupDate] = useState("");
  const [clockText, setClockText] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [weather, setWeather] = useState<Record<string, { temp: number; code: number }>>({});

  const effectiveMinTime = "00:00";
  const effectiveMaxTime = "23:45";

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
  const cityWeather = weather[pickupLocation];
  const wInfo = cityWeather ? weatherLabel(cityWeather.code) : null;
  const isOneWay = pickupLocation !== returnLocation;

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

    if (pickupTime < effectiveMinTime || pickupTime > effectiveMaxTime) {
      setError(`Pickup time must be between ${effectiveMinTime} and ${effectiveMaxTime}.`);
      return;
    }
    if (returnTime < effectiveMinTime || returnTime > effectiveMaxTime) {
      setError(`Return time must be between ${effectiveMinTime} and ${effectiveMaxTime}.`);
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
      returnLocation,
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
        heroMode || elevated
          ? "glass-dock relative z-30 overflow-visible rounded-3xl border border-fog bg-white"
          : "relative z-30 overflow-visible rounded-2xl border border-fog bg-white shadow-md"
      }
    >
      {/* Top live status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fog px-5 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-bush/10 px-2.5 py-0.5 text-[11px] font-bold text-bush">
            <span className="h-1.5 w-1.5 rounded-full bg-bush" aria-hidden="true" />
            Instant NZ Booking
          </span>
          {clockText && (
            <span className="price-mono text-xs font-medium text-stone">{clockText} NZT</span>
          )}
          {isOneWay && (
            <span className="rounded-full bg-rust/10 px-2.5 py-0.5 text-[11px] font-semibold text-rust">
              One-way ({pickupLocation} &rarr; {returnLocation})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPickupLocation(returnLocation);
              setReturnLocation(pickupLocation);
            }}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-fog bg-bone px-2.5 py-1 text-[11px] font-semibold text-ink transition-colors hover:border-stone/60"
            title="Swap pickup and drop-off locations"
          >
            <span aria-hidden="true">&#8644;</span>
            <span>Swap cities</span>
          </button>

          {cityWeather && wInfo && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-fog bg-bone px-2.5 py-1 text-[11px] font-medium text-ink">
              <span aria-hidden="true">{wInfo.icon}</span>
              <span>{pickupLocation}</span>
              <span className="price-mono font-semibold">{cityWeather.temp}&deg;C</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Search Inputs */}
      <div className="space-y-4 p-5 md:p-6">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="w-full min-w-0 lg:col-span-2">
            <LocationDropdown
              label="Pickup"
              ariaLabel="Pickup location"
              value={pickupLocation}
              onChange={setPickupLocation}
            />
          </div>

          <div className="w-full min-w-0 lg:col-span-2">
            <LocationDropdown
              label="Drop-off"
              ariaLabel="Drop-off location"
              value={returnLocation}
              onChange={setReturnLocation}
            />
          </div>

          <label className="block w-full min-w-0 lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink">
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

          <label className="block w-full min-w-0 lg:col-span-1">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink">
              Time <span className="text-rust">*</span>
            </span>
            <TimePicker
              value={pickupTime}
              onChange={setPickupTime}
              min={effectiveMinTime}
              max={effectiveMaxTime}
              ariaLabel="Pickup time"
            />
          </label>

          <label className="block w-full min-w-0 lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink">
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

          <label className="block w-full min-w-0 lg:col-span-1">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink">
              Time <span className="text-rust">*</span>
            </span>
            <TimePicker
              value={returnTime}
              onChange={setReturnTime}
              min={effectiveMinTime}
              max={effectiveMaxTime}
              ariaLabel="Return time"
              align="right"
            />
          </label>

          <div className="sm:col-span-2 lg:col-span-2">
            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-rust px-5 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-rust-dark hover:shadow-md"
            >
              <span>Search cars</span>
              <span aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
