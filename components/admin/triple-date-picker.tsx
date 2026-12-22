"use client";

import { useEffect, useMemo, useState } from "react";
import { DatePicker } from "@/components/customer/date-picker";

const MONTHS = [
  { value: "01", label: "Jan" },
  { value: "02", label: "Feb" },
  { value: "03", label: "Mar" },
  { value: "04", label: "Apr" },
  { value: "05", label: "May" },
  { value: "06", label: "Jun" },
  { value: "07", label: "Jul" },
  { value: "08", label: "Aug" },
  { value: "09", label: "Sep" },
  { value: "10", label: "Oct" },
  { value: "11", label: "Nov" },
  { value: "12", label: "Dec" },
] as const;

function parseIso(iso?: string): { y: number; m: number; d: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [ys, ms, ds] = iso.split("-");
  const y = Number(ys);
  const m = Number(ms);
  const d = Number(ds);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

type Props = {
  value: string;
  onChange: (isoDate: string) => void;
  ariaLabel: string;
  min?: string;
  max?: string;
  minYear?: number;
  maxYear?: number;
  align?: "left" | "right";
};

export function TripleDatePicker({
  value,
  onChange,
  ariaLabel,
  min,
  max,
  minYear,
  maxYear,
  align = "left",
}: Props) {
  const minParsed = parseIso(min);
  const maxParsed = parseIso(max);
  const currentYear = Number(
    new Date().toLocaleDateString("en-CA", { timeZone: "Pacific/Auckland" }).slice(0, 4),
  );

  const startYear = minYear ?? (minParsed ? minParsed.y : 1995);
  const endYear = maxYear ?? (maxParsed ? maxParsed.y : currentYear + 10);

  const [dayStr, setDayStr] = useState("");
  const [monthStr, setMonthStr] = useState("");
  const [yearStr, setYearStr] = useState("");

  useEffect(() => {
    const p = parseIso(value);
    if (p) {
      setYearStr(String(p.y));
      setMonthStr(pad2(p.m));
      setDayStr(pad2(p.d));
    } else if (!value) {
      setYearStr("");
      setMonthStr("");
      setDayStr("");
    }
  }, [value]);

  const years = useMemo(() => {
    const list: number[] = [];
    if (maxParsed && !minParsed) {
      for (let y = endYear; y >= startYear; y--) list.push(y);
    } else {
      for (let y = startYear; y <= endYear; y++) list.push(y);
    }
    return list;
  }, [startYear, endYear, maxParsed, minParsed]);

  const activeYear = yearStr ? Number(yearStr) : currentYear;
  const activeMonth = monthStr ? Number(monthStr) : 1;
  const maxDayForMonth = monthStr ? daysInMonth(activeYear, activeMonth) : 31;

  const isMonthDisabled = (monthNum: number): boolean => {
    if (!yearStr) return false;
    const y = Number(yearStr);
    if (minParsed && y === minParsed.y && monthNum < minParsed.m) return true;
    if (maxParsed && y === maxParsed.y && monthNum > maxParsed.m) return true;
    return false;
  };

  const isDayDisabled = (dayNum: number): boolean => {
    if (!yearStr || !monthStr) return false;
    const y = Number(yearStr);
    const m = Number(monthStr);
    if (minParsed && y === minParsed.y && m === minParsed.m && dayNum < minParsed.d) return true;
    if (maxParsed && y === maxParsed.y && m === maxParsed.m && dayNum > maxParsed.d) return true;
    return false;
  };

  const commitIfValid = (nextY: string, nextM: string, nextD: string) => {
    if (!nextY && !nextM && !nextD) {
      onChange("");
      return;
    }
    if (!nextY || !nextM || !nextD) return;

    const y = Number(nextY);
    const m = Number(nextM);
    const maxD = daysInMonth(y, m);
    let d = Math.min(Number(nextD), maxD);

    let iso = toIso(y, m, d);
    if (min && iso < min) {
      const mp = parseIso(min);
      if (mp && y === mp.y && m === mp.m) {
        d = mp.d;
        iso = min;
      } else {
        onChange("");
        return;
      }
    }
    if (max && iso > max) {
      const xp = parseIso(max);
      if (xp && y === xp.y && m === xp.m) {
        d = xp.d;
        iso = max;
      } else {
        onChange("");
        return;
      }
    }

    const clampedD = pad2(d);
    if (clampedD !== nextD) setDayStr(clampedD);
    onChange(iso);
  };

  const handleDayChange = (nextD: string) => {
    setDayStr(nextD);
    commitIfValid(yearStr, monthStr, nextD);
  };

  const handleMonthChange = (nextM: string) => {
    setMonthStr(nextM);
    let nextD = dayStr;
    if (nextM && dayStr) {
      const maxD = daysInMonth(activeYear, Number(nextM));
      if (Number(dayStr) > maxD) {
        nextD = pad2(maxD);
        setDayStr(nextD);
      }
    }
    commitIfValid(yearStr, nextM, nextD);
  };

  const handleYearChange = (nextY: string) => {
    setYearStr(nextY);
    let nextM = monthStr;
    let nextD = dayStr;
    if (nextY && nextM) {
      const y = Number(nextY);
      const m = Number(nextM);
      if (minParsed && y === minParsed.y && m < minParsed.m) {
        nextM = pad2(minParsed.m);
        setMonthStr(nextM);
      } else if (maxParsed && y === maxParsed.y && m > maxParsed.m) {
        nextM = pad2(maxParsed.m);
        setMonthStr(nextM);
      }
      if (nextD) {
        const maxD = daysInMonth(y, Number(nextM));
        if (Number(nextD) > maxD) {
          nextD = pad2(maxD);
          setDayStr(nextD);
        }
      }
    }
    commitIfValid(nextY, nextM, nextD);
  };

  const selectClass =
    "h-10 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium text-[#0B3048] outline-none transition focus:border-[#0B3048] focus:ring-2 focus:ring-[#0B3048]/15";

  return (
    <div className="grid w-full min-w-0 grid-cols-[minmax(60px,72px)_minmax(74px,1fr)_minmax(74px,88px)_40px] items-center gap-1.5">
      <select
        aria-label={`${ariaLabel} day`}
        value={dayStr}
        onChange={(e) => handleDayChange(e.target.value)}
        className={selectClass}
      >
        <option value="">Day</option>
        {Array.from({ length: maxDayForMonth }, (_, i) => {
          const d = i + 1;
          const val = pad2(d);
          return (
            <option key={val} value={val} disabled={isDayDisabled(d)}>
              {val}
            </option>
          );
        })}
      </select>

      <select
        aria-label={`${ariaLabel} month`}
        value={monthStr}
        onChange={(e) => handleMonthChange(e.target.value)}
        className={selectClass}
      >
        <option value="">Month</option>
        {MONTHS.map((m, idx) => (
          <option key={m.value} value={m.value} disabled={isMonthDisabled(idx + 1)}>
            {m.label}
          </option>
        ))}
      </select>

      <select
        aria-label={`${ariaLabel} year`}
        value={yearStr}
        onChange={(e) => handleYearChange(e.target.value)}
        className={selectClass}
      >
        <option value="">Year</option>
        {years.map((y) => (
          <option key={y} value={String(y)}>
            {y}
          </option>
        ))}
      </select>

      <div
        title={`Open ${ariaLabel} calendar`}
        className="relative h-10 w-10 shrink-0 overflow-visible [&_button]:!flex [&_button]:!h-10 [&_button]:!min-h-10 [&_button]:!w-10 [&_button]:!items-center [&_button]:!justify-center [&_button]:!overflow-hidden [&_button]:!px-0 [&_button]:!py-0 [&_button>span]:!sr-only"
      >
        <DatePicker
          ariaLabel={ariaLabel}
          value={value}
          onChange={onChange}
          mode="pickup"
          quickMonthYear
          min={min}
          max={max}
          align={align}
        />
      </div>
    </div>
  );
}
