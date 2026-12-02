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
  useEffect(() => {
    if (initialValues?.pickupLocation) {
      setPickupLocation(initialValues.pickupLocation);
    }
  }, [initialValues?.pickupLocation]);
  const [branchOpen, setBranchOpen] = useState(false);
  const branchWrapRef = useRef<HTMLDivElement | null>(null);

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
    if (!branchOpen) return;
    function onDown(e: MouseEvent) {
      if (branchWrapRef.current && !branchWrapRef.current.contains(e.target as Node)) {
        setBranchOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [branchOpen]);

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
        heroMode
          ? "relative z-30 overflow-visible rounded-2xl border-2 border-bush/25 bg-white shadow-[0_20px_50px_-15px_rgba(24,58,44,0.18)]"
          : elevated
            ? "glass-dock relative z-30 rounded-2xl border border-bush/25 bg-white/95 p-5 shadow-lg md:p-6"
            : "relative z-30 rounded-xl border border-fog bg-white p-4 shadow-sm md:p-5"
      }
    >
      {/* Top Status Bar: Date/Time on left, Weather aligned on right */}
      <div
        className={
          heroMode
            ? "flex items-center justify-between gap-2 rounded-t-[14px] bg-bush px-5 py-3 text-xs text-bone"
            : "mb-4 flex items-center justify-between gap-2 border-b border-fog/70 pb-3 text-xs text-stone"
        }
      >
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              heroMode ? "bg-rust" : "bg-bush"
            }`}
            aria-hidden="true"
          />
          {clockText && (
            <span
              className={`price-mono font-medium ${
                heroMode ? "text-bone" : "text-ink"
              }`}
            >
              {clockText}
            </span>
          )}
        </div>

        {cityWeather && wInfo && (
          <span
            className={
              heroMode
                ? "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-bone/25 bg-bone/10 px-2.5 py-0.5 text-[11px] font-medium text-bone"
                : "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-fog bg-bone px-2.5 py-0.5 text-[11px] font-medium text-ink"
            }
          >
            <span aria-hidden="true">{wInfo.icon}</span>
            <span>{pickupLocation}</span>
            <span className="price-mono font-semibold">
              {cityWeather.temp}&deg;C
            </span>
            <span className={heroMode ? "text-bone/85" : "text-stone"}>
              · {wInfo.text}
            </span>
          </span>
        )}
      </div>

      <div className={heroMode ? "space-y-4 p-5 md:p-6" : ""}>
        <div
          className={
            heroMode
              ? "grid gap-4 sm:grid-cols-2"
              : "grid gap-3.5 md:flex md:items-end md:gap-3"
          }
        >
          {/* Interactive Pickup Branch Dropdown */}
          <div
            ref={branchWrapRef}
            className={
              heroMode
                ? "relative sm:col-span-2"
                : "relative w-full md:w-[215px] md:shrink-0"
            }
          >
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-bush">
              Pickup branch <span className="text-rust">*</span>
            </span>
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={branchOpen}
              aria-label="Pickup branch"
              onClick={() => setBranchOpen((o) => !o)}
              className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-rust/30 ${
                branchOpen
                  ? "border-bush bg-white shadow-xs"
                  : "border-fog bg-bone hover:border-bush/50"
              }`}
            >
              <span className="inline-flex items-center gap-2 font-medium text-ink">
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-bush" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M9.69 18.933l.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 00.281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 103 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 002.273 1.765 11.842 11.842 0 00.976.544l.062.029.018.008.006.003zM10 11.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{pickupLocation}</span>
              </span>
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className={`h-4 w-4 text-stone transition-transform ${
                  branchOpen ? "rotate-180 text-bush" : ""
                }`}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
              </svg>
            </button>

            {branchOpen && (
              <ul
                role="listbox"
                aria-label="Pickup branch options"
                className="absolute top-full left-0 z-50 mt-1.5 w-full overflow-hidden rounded-xl border border-fog bg-white p-1.5 shadow-xl"
              >
                {locations.map((loc) => {
                  const selected = pickupLocation === loc;
                  return (
                    <li key={loc}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setPickupLocation(loc);
                          setBranchOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                          selected
                            ? "bg-bush font-semibold text-bone"
                            : "text-ink hover:bg-bone"
                        }`}
                      >
                        <span>{loc} Branch</span>
                        {selected && <span aria-hidden="true">&#10003;</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <label className={heroMode ? "block w-full min-w-0" : "w-full min-w-0 md:min-w-[165px] md:flex-1"}>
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

          <label className={heroMode ? "block w-full min-w-0" : "w-full min-w-0 md:min-w-[130px] md:flex-1"}>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Pickup time <span className="text-rust">*</span>
            </span>
            <TimePicker
              value={pickupTime}
              onChange={setPickupTime}
              min={effectiveMinTime}
              max={effectiveMaxTime}
              ariaLabel="Pickup time"
            />
          </label>

          <label className={heroMode ? "block w-full min-w-0" : "w-full min-w-0 md:min-w-[165px] md:flex-1"}>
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
              align={heroMode ? "left" : "right"}
            />
          </label>

          <label className={heroMode ? "block w-full min-w-0" : "w-full min-w-0 md:min-w-[130px] md:flex-1"}>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Return time <span className="text-rust">*</span>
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

          <button
            type="submit"
            className={
              heroMode
                ? "sm:col-span-2 mt-1 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-rust px-6 py-3 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:bg-rust-dark hover:shadow-lg"
                : "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-rust px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-rust-dark hover:shadow md:min-w-[125px] md:shrink-0"
            }
          >
            <span>{heroMode ? "Search available cars" : "Search"}</span>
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
      </div>
    </form>
  );
}
