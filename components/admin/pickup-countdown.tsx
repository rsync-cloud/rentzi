"use client";

import { useEffect, useState } from "react";

function formatTimeLeft(targetMs: number, nowMs: number): string {
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return "Passed";

  const totalMinutes = Math.floor(diffMs / 60_000);
  const oneDayMinutes = 24 * 60;

  if (totalMinutes < oneDayMinutes) {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  }

  const days = Math.floor(totalMinutes / oneDayMinutes);
  if (days >= 14 && days % 7 === 0) {
    const weeks = days / 7;
    return `${weeks} week${weeks === 1 ? "" : "s"}`;
  }
  return `${days} day${days === 1 ? "" : "s"}`;
}

export function PickupCountdown({ pickupDateIso }: { pickupDateIso: string }) {
  const targetMs = Date.parse(pickupDateIso);
  const [label, setLabel] = useState<string>(() =>
    Number.isFinite(targetMs) ? formatTimeLeft(targetMs, Date.now()) : "-",
  );

  useEffect(() => {
    if (!Number.isFinite(targetMs)) return;
    const tick = () => setLabel(formatTimeLeft(targetMs, Date.now()));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  return (
    <span className="price-mono rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#0B3048]">
      TIME LEFT: {label}
    </span>
  );
}
