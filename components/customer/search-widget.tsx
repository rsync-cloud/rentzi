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

function addDaysToIso(iso: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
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
}: {
  label: string;
  ariaLabel: string;
  value: string;
  onChange: (val: string) => void;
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
      <span className="mb-1.5 block truncate text-[11px] font-bold uppercase tracking-wider text-slate-200">
        {label} <span className="text-[#B9F12F]">*</span>
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#0B3048]/30 ${
          open
            ? "border-[#0B3048] bg-white shadow-md"
            : "border-[#0B3048]/15 bg-white/95 hover:border-[#0B3048] hover:bg-white"
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-2 truncate font-semibold text-[#0B3048]">
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-[#0B3048]" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M9.69 18.933l.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 00.281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 103 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 002.273 1.765 11.842 11.842 0 00.976.544l.062.029.018.008.006.003zM10 11.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z"
              clipRule="evenodd"
            />
          </svg>
          <span className="truncate">{value}</span>
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`h-4 w-4 shrink-0 text-[#0B3048]/70 transition-transform ${
            open ? "rotate-180 text-[#0B3048]" : ""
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
          className="absolute top-full left-0 z-[60] mt-2 w-full min-w-[180px] overflow-hidden rounded-2xl border border-[#B9F12F]/40 bg-[#0B3048] p-1.5 text-[#F2F0EA] shadow-2xl"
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
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                    selected
                      ? "bg-[#B9F12F] text-[#0B3048]"
                      : "text-[#F2F0EA] hover:bg-white/10 hover:text-[#B9F12F]"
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
  const [returnDate, setReturnDate] = useState(() => initialValues?.returnDate ?? offsetDateNz(4));
  const [returnTime, setReturnTime] = useState(initialValues?.returnTime ?? "09:00");
  const [returnManuallySet, setReturnManuallySet] = useState(Boolean(initialValues?.returnDate));
  const [error, setError] = useState<string | null>(null);
  const [minPickupDate, setMinPickupDate] = useState("");
  const [clockText, setClockText] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [weather, setWeather] = useState<Record<string, { temp: number; code: number }>>({});
  const [pondRipples, setPondRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const formWrapRef = useRef<HTMLDivElement | null>(null);
  const lastSpawnRef = useRef<number>(0);

  function spawnPondRipple(clientX: number, clientY: number, force = false) {
    const el = formWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    setPointerPos({ x, y, active: true });

    const now = Date.now();
    if (!force && now - lastSpawnRef.current < 130) return;
    lastSpawnRef.current = now;

    const id = now + Math.random();
    setPondRipples((prev) => [...prev.slice(-8), { id, x, y }]);
    setTimeout(() => {
      setPondRipples((prev) => prev.filter((r) => r.id !== id));
    }, 1150);
  }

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
  const isLiquidHero = heroMode || elevated;

  function handlePickupDateChange(nextPickup: string) {
    setPickupDate(nextPickup);
    if (!nextPickup) return;
    if (!returnManuallySet || !returnDate || returnDate < nextPickup) {
      setReturnDate(addDaysToIso(nextPickup, 3));
      setReturnManuallySet(false);
    }
  }

  function handleReturnDateChange(nextReturn: string) {
    setReturnDate(nextReturn);
    setReturnManuallySet(Boolean(nextReturn));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!pickupDate || !returnDate) {
      setError("Please select or type both pickup and return dates.");
      return;
    }

    if (minPickupDate && pickupDate < minPickupDate) {
      setError("Past dates cannot be selected.");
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
    <div
      ref={formWrapRef}
      onPointerMove={(e) => spawnPondRipple(e.clientX, e.clientY, false)}
      onPointerDown={(e) => spawnPondRipple(e.clientX, e.clientY, true)}
      onPointerLeave={() => setPointerPos((p) => ({ ...p, active: false }))}
      className="relative z-30"
    >
      {isLiquidHero && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 sm:-inset-3 -rotate-[0.4deg] rounded-[44px_28px_46px_30px] border border-[#B9F12F]/30 bg-[#B9F12F]/10 backdrop-blur-md"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rotate-[0.35deg] rounded-[34px_46px_32px_44px] border border-[#0B3048]/15 bg-[#0B3048]/5 dark:border-white/15 dark:bg-white/5 backdrop-blur-lg"
          />
        </>
      )}

      <form
        onSubmit={onSubmit}
        className={
          isLiquidHero
            ? "search-glass-surface relative overflow-visible rounded-[34px_24px_38px_26px] ring-1 ring-white/70"
            : "search-glass-surface relative overflow-visible rounded-3xl ring-1 ring-white/70"
        }
      >
        {/* Cursor-Reactive Water Pond Layer */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          {pointerPos.active && (
            <div
              style={{
                left: `${pointerPos.x}px`,
                top: `${pointerPos.y}px`,
                transform: "translate(-50%, -50%)",
              }}
              className="absolute h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(185,241,47,0.18)_0%,rgba(0,245,212,0.08)_48%,transparent_72%)] transition-opacity duration-200"
            />
          )}
          {pondRipples.map((r) => (
            <span
              key={r.id}
              style={{ left: `${r.x}px`, top: `${r.y}px` }}
              className="search-pond-ripple"
            />
          ))}
        </div>
        <div className="relative z-10 space-y-4 p-5 md:px-7 md:py-6">
          {/* Integrated Live Status Strip with Equal-Sized Action & Weather Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#0B3048]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#B9F12F] px-4 text-xs font-extrabold text-[#0B3048]">
                <span className="h-2 w-2 rounded-full bg-[#0B3048]" aria-hidden="true" />
                Live Fleet Search
              </span>
              {clockText && (
                <span className="price-mono inline-flex h-9 items-center rounded-full border border-[#0B3048]/15 bg-white/95 px-4 text-xs font-bold text-[#0B3048]">
                  {clockText} NZT
                </span>
              )}
              {isOneWay && (
                <span className="inline-flex h-9 items-center rounded-full border border-[#B9F12F]/40 bg-[#B9F12F]/20 px-4 text-xs font-bold text-[#B9F12F]">
                  One-way ({pickupLocation} &rarr; {returnLocation})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPickupLocation(returnLocation);
                  setReturnLocation(pickupLocation);
                }}
                className="inline-flex h-9 min-w-[168px] items-center justify-center gap-2 rounded-full border border-[#0B3048]/15 bg-white/95 px-4 text-xs font-bold text-[#0B3048] shadow-2xs transition-colors hover:bg-[#0B3048] hover:text-[#B9F12F]"
                title="Swap pickup and drop-off locations"
              >
                <span aria-hidden="true">&#8644;</span>
                <span>Swap location</span>
              </button>

              {cityWeather && wInfo && (
                <span className="inline-flex h-9 min-w-[168px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#0B3048]/15 bg-white/95 px-4 text-xs font-bold text-[#0B3048] shadow-2xs">
                  <span aria-hidden="true">{wInfo.icon}</span>
                  <span>{pickupLocation}</span>
                  <span className="price-mono">{cityWeather.temp}&deg;C</span>
                  <span className="font-semibold text-[#0B3048]/75">&middot; {wInfo.text}</span>
                </span>
              )}
            </div>
          </div>

          {/* Single-Line Locations (Wider) + Separate Pickup & Return Dates (Compact) + Times + CTA */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(130px,1fr)_minmax(130px,1fr)_168px_118px_168px_118px_auto] lg:items-end lg:gap-2.5">
            <div className="w-full min-w-0 w-full min-w-0">
              <LocationDropdown
                label="Pickup"
                ariaLabel="Pickup location"
                value={pickupLocation}
                onChange={setPickupLocation}
              />
            </div>

            <div className="w-full min-w-0 w-full min-w-0">
              <LocationDropdown
                label="Drop-off"
                ariaLabel="Drop-off location"
                value={returnLocation}
                onChange={setReturnLocation}
              />
            </div>

            <div className="w-full min-w-0 w-full min-w-0">
              <span className="mb-1.5 block truncate text-[11px] font-bold uppercase tracking-wider text-slate-200">
                Pickup date <span className="text-[#B9F12F]">*</span>
              </span>
              <DatePicker
                value={pickupDate}
                onChange={handlePickupDateChange}
                min={minPickupDate || undefined}
                max={maxDate || undefined}
                ariaLabel="Pickup date"
                placeholder="DD/MM/YYYY"
                mode="pickup"
              />
            </div>

            <div className="w-full min-w-0 w-full min-w-0">
              <span className="mb-1.5 block truncate text-[11px] font-bold uppercase tracking-wider text-slate-200">
                Pickup time <span className="text-[#B9F12F]">*</span>
              </span>
              <TimePicker
                value={pickupTime}
                onChange={setPickupTime}
                min={effectiveMinTime}
                max={effectiveMaxTime}
                ariaLabel="Pickup time"
              />
            </div>

            <div className="w-full min-w-0 w-full min-w-0">
              <span className="mb-1.5 block truncate text-[11px] font-bold uppercase tracking-wider text-slate-200">
                Return date <span className="text-[#B9F12F]">*</span>
              </span>
              <DatePicker
                value={returnDate}
                onChange={handleReturnDateChange}
                min={minReturnDate || undefined}
                max={maxDate || undefined}
                ariaLabel="Return date"
                placeholder="DD/MM/YYYY"
                fallbackViewIso={pickupDate || minPickupDate}
                rangeStartIso={pickupDate || undefined}
                mode="return"
                align="right"
              />
            </div>

            <div className="w-full min-w-0 w-full min-w-0">
              <span className="mb-1.5 block truncate text-[11px] font-bold uppercase tracking-wider text-slate-200">
                Return time <span className="text-[#B9F12F]">*</span>
              </span>
              <TimePicker
                value={returnTime}
                onChange={setReturnTime}
                min={effectiveMinTime}
                max={effectiveMaxTime}
                ariaLabel="Return time"
                align="right"
              />
            </div>

            <div className="w-full lg:w-auto lg:shrink-0">
              <button
                type="submit"
                className="inline-flex h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#B9F12F] px-6 text-xs font-extrabold text-[#0B3048] shadow-[0_8px_24px_-4px_rgba(185,241,47,0.55)] transition-all duration-200 hover:bg-[#C7F64B] hover:shadow-[0_10px_28px_-4px_rgba(185,241,47,0.75)] lg:w-auto"
              >
                <span>Search cars</span>
                <span aria-hidden="true">&rarr;</span>
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-[#0B3048]/20 bg-white px-4 py-2.5 text-xs font-semibold text-error">
              {error}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
