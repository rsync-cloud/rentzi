"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { CalendarVehicle, CalendarBooking, CalendarBlock } from "@/lib/admin/calendar-data";
import { rescheduleBooking } from "@/app/(admin)/admin/(shell)/calendar/actions";
import { formatNZD, formatDate } from "@/lib/format";

const DAY_MS = 86_400_000;
const DAY_WIDTH = 68;
const MIN_ROW_HEIGHT = 56;
const HEADER_HEIGHT = 48;
const VEHICLE_COL_WIDTH = 180;
const BLOCK_HEIGHT = 48;
const LANE_HEIGHT = 52;
const ROW_PADDING = 4;

type Range = { startIso: string; days: number };

// Solid, brand-aligned status colours.
// Confirmed  bush green  #2A4D3A / #F7F4EE
// Hired      rust        #B8542A / #F7F4EE
// Reserved   amber       #D9A22A / #1C1B18
// Returned   warm stone  #D6D2C7 / #1C1B18
// Closed     pale stone  #E8E5DD / #7A756C
const STATUS_COLORS: Record<string, string> = {
  Reserved:  "bg-[#D9A22A] text-[#1C1B18] border-[#B8851F]",
  Confirmed: "bg-[#2A4D3A] text-[#F7F4EE] border-[#1D3629]",
  Hired:     "bg-[#B8542A] text-[#F7F4EE] border-[#983F1D]",
  Overdue:   "bg-[#9E2A2B] text-[#F7F4EE] border-[#781D1E] ring-2 ring-[#9E2A2B]/30",
  Returned:  "bg-[#D6D2C7] text-[#1C1B18] border-[#B0A89C]",
  Closed:    "bg-[#E8E5DD] text-[#7A756C] border-[#C8C2B5]",
};

const BLOCKED_BG = "bg-[#1C1B18] text-[#F7F4EE]";

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function addDays(iso: string, n: number): string {
  const d = parseIso(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function dayDiff(aIso: string, bIso: string): number {
  return Math.round((parseIso(bIso).getTime() - parseIso(aIso).getTime()) / DAY_MS);
}

function isWeekend(iso: string): boolean {
  const day = parseIso(iso).getUTCDay();
  return day === 0 || day === 6;
}

function isSunday(iso: string): boolean {
  return parseIso(iso).getUTCDay() === 0;
}

function dayLabel(iso: string): { dow: string; num: string; month: string } {
  const d = parseIso(iso);
  const dow = new Intl.DateTimeFormat("en-NZ", { weekday: "short", timeZone: "UTC" }).format(d);
  const num = String(d.getUTCDate());
  const month = new Intl.DateTimeFormat("en-NZ", { month: "short", timeZone: "UTC" }).format(d);
  return { dow, num, month };
}

function getBookingTimes(b: CalendarBooking): { pickupTime: string; returnTime: string } {
  return {
    pickupTime: b.pickupTime || "09:00",
    returnTime: b.returnTime || "09:00",
  };
}

function hasRealTimes(b: CalendarBooking): boolean {
  return !!(b.pickupTime && b.pickupTime.trim() && b.returnTime && b.returnTime.trim());
}

type Positioned = {
  booking: CalendarBooking;
  startIdx: number;
  endIdx: number;
  lane: number;
};

/**
 * Assign lanes to bookings that overlap on the same day column so they can
 * be stacked vertically instead of drawn on top of each other. Standard
 * Gantt/swimlane greedy algorithm: sort by start, place in first lane whose
 * last booking ends strictly before this one starts.
 */
function layoutRow(
  bookings: CalendarBooking[],
  rangeStartIso: string,
  totalDays: number,
): { items: Positioned[]; laneCount: number } {
  const positioned = bookings
    .map((b) => {
      const startIdx = Math.max(0, dayDiff(rangeStartIso, b.pickupDateIso));
      const endIdx = Math.min(totalDays - 1, dayDiff(rangeStartIso, b.returnDateIso));
      return { booking: b, startIdx, endIdx };
    })
    .filter((p) => p.endIdx >= 0 && p.startIdx < totalDays)
    .sort((a, b) => a.startIdx - b.startIdx || a.endIdx - b.endIdx);

  const lanes: Array<Array<{ startIdx: number; endIdx: number }>> = [];
  const items: Positioned[] = [];

  for (const p of positioned) {
    let lane = -1;
    for (let i = 0; i < lanes.length; i++) {
      const last = lanes[i][lanes[i].length - 1];
      if (last.endIdx < p.startIdx) {
        lane = i;
        break;
      }
    }
    if (lane === -1) {
      lane = lanes.length;
      lanes.push([]);
    }
    lanes[lane].push({ startIdx: p.startIdx, endIdx: p.endIdx });
    items.push({ ...p, lane });
  }

  return { items, laneCount: Math.max(1, lanes.length) };
}

type PendingDrop = {
  booking: CalendarBooking;
  newPickup: string;
  newReturn: string;
  newPickupTime: string;
  newReturnTime: string;
  delta: number;
  sameDayWarning: boolean;
};

export function CalendarGrid({
  vehicles,
  bookings,
  blocks,
  range,
  canWrite,
}: {
  vehicles: CalendarVehicle[];
  bookings: CalendarBooking[];
  blocks: CalendarBlock[];
  range: Range;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dragging, setDragging] = useState<CalendarBooking | null>(null);
  const [dropDate, setDropDate] = useState<string | null>(null);
  const [pendingDrop, setPendingDrop] = useState<PendingDrop | null>(null);

  const draggingRef = useRef<CalendarBooking | null>(null);

  const days = useMemo(
    () => Array.from({ length: range.days }, (_, i) => addDays(range.startIso, i)),
    [range.startIso, range.days],
  );

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  function bookingsForVehicle(vehicleId: string): CalendarBooking[] {
    return bookings.filter((b) => b.vehicleId === vehicleId);
  }

  function blocksForVehicle(vehicleId: string): CalendarBlock[] {
    return blocks.filter((b) => b.vehicleId === vehicleId);
  }

  function onDragStart(b: CalendarBooking) {
    draggingRef.current = b;
    setDragging(b);
    setError(null);
    setSuccess(null);
  }

  function onDragEnd() {
    setDragging(null);
    setDropDate(null);
    setTimeout(() => {
      draggingRef.current = null;
    }, 100);
  }

  function onContainerDragOver(e: React.DragEvent<HTMLDivElement>) {
    if (!dragging) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left + e.currentTarget.scrollLeft - VEHICLE_COL_WIDTH;
    const dayIndex = Math.floor(x / DAY_WIDTH);
    if (dayIndex < 0 || dayIndex >= days.length) {
      setDropDate(null);
      return;
    }
    setDropDate(days[dayIndex]);
  }

  function onContainerDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!dragging || !dropDate) {
      onDragEnd();
      return;
    }
    if (!canWrite) {
      setError("You have read-only access.");
      onDragEnd();
      return;
    }

    const delta = dayDiff(dragging.pickupDateIso, dropDate);
    if (delta === 0) {
      onDragEnd();
      return;
    }

    const newPickup = addDays(dragging.pickupDateIso, delta);
    const newReturn = addDays(dragging.returnDateIso, delta);
    const times = getBookingTimes(dragging);
    const isSameDay = newPickup === newReturn;
    const sameDayWarning = isSameDay && !hasRealTimes(dragging);

    setPendingDrop({
      booking: dragging,
      newPickup,
      newReturn,
      newPickupTime: times.pickupTime,
      newReturnTime: times.returnTime,
      delta,
      sameDayWarning,
    });

    setDragging(null);
    setDropDate(null);
    setTimeout(() => {
      draggingRef.current = null;
    }, 100);
  }

  function confirmReschedule() {
    if (!pendingDrop) return;
    if (pendingDrop.sameDayWarning) {
      setPendingDrop(null);
      setError("This would create a same-day booking and the original pickup/return times are unknown. Edit the booking directly to reschedule.");
      return;
    }

    const { booking, newPickup, newReturn, newPickupTime, newReturnTime } = pendingDrop;
    startTransition(async () => {
      const res = await rescheduleBooking({
        bookingId: booking.id,
        newPickupDateIso: newPickup,
        newReturnDateIso: newReturn,
        newPickupTime,
        newReturnTime,
      });
      setPendingDrop(null);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccess(`Rescheduled ${booking.reference} to ${newPickup} - ${newReturn}`);
      router.refresh();
    });
  }

  function cancelReschedule() {
    setPendingDrop(null);
  }

  if (vehicles.length === 0) {
    return (
      <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
        No vehicles match the current filters.
      </div>
    );
  }

  const totalWidth = VEHICLE_COL_WIDTH + days.length * DAY_WIDTH;

  return (
    <div className="space-y-3">
      {(error || success) && (
        <div className={`rounded-sm border px-3 py-2 text-xs ${
          error ? "border-error/40 bg-error/10 text-error" : "border-success/40 bg-success/10 text-success"
        }`}>
          {error ?? success}
          {pending && " Saving..."}
        </div>
      )}

      <div
        className="overflow-auto rounded-sm border border-fog bg-white"
        style={{ maxHeight: "calc(100vh - 220px)" }}
        onDragOver={onContainerDragOver}
        onDrop={onContainerDrop}
      >
        <div style={{ width: totalWidth }}>
          {/* Header row */}
          <div
            className="sticky top-0 z-20 flex border-b border-fog bg-bone"
            style={{ height: HEADER_HEIGHT }}
          >
            <div
              className="sticky left-0 z-30 flex shrink-0 items-center border-r border-fog bg-bone px-3 text-xs font-medium uppercase tracking-wider text-stone"
              style={{ width: VEHICLE_COL_WIDTH }}
            >
              Vehicle
            </div>
            {days.map((iso) => {
              const { dow, num, month } = dayLabel(iso);
              const isToday = iso === today;
              const isWeekendDay = isWeekend(iso);
              const isSundayCol = isSunday(iso);
              const isDropTarget = dropDate === iso;

              const bgClass = isToday ? "bg-rust/10" : isWeekendDay ? "bg-fog/30" : "";
              const borderClass = isSundayCol ? "border-r-2 border-fog" : "border-r border-fog";

              return (
                <div
                  key={iso}
                  className={`flex shrink-0 flex-col items-center justify-center ${borderClass} text-xs ${bgClass} ${
                    isDropTarget ? "ring-2 ring-inset ring-rust" : ""
                  }`}
                  style={{ width: DAY_WIDTH }}
                >
                  <span className={`text-[10px] uppercase tracking-wider ${isToday ? "text-rust font-medium" : "text-stone"}`}>
                    {dow}
                  </span>
                  <span className={`price-mono ${isToday ? "text-rust font-medium" : "text-ink"}`}>{num}</span>
                  <span className="text-[9px] text-stone">{month}</span>
                </div>
              );
            })}
          </div>

          {/* Vehicle rows */}
          {vehicles.map((v) => {
            const vBookings = bookingsForVehicle(v.id);
            const vBlocks = blocksForVehicle(v.id);
            const layout = layoutRow(vBookings, range.startIso, days.length);
            const rowHeight = Math.max(MIN_ROW_HEIGHT, layout.laneCount * LANE_HEIGHT + ROW_PADDING);

            return (
              <div
                key={v.id}
                className="relative flex border-b border-fog"
                style={{ height: rowHeight }}
              >
                <div
                  className="sticky left-0 z-10 flex shrink-0 flex-col justify-center border-r border-fog bg-white px-3"
                  style={{ width: VEHICLE_COL_WIDTH }}
                >
                  <p className="price-mono text-xs font-medium text-ink">{v.rego}</p>
                  <p className="truncate text-[11px] text-stone">{v.make} {v.model}</p>
                  <p className="truncate text-[10px] text-stone/70">{v.location.name}</p>
                </div>
                <div className="relative flex-1">
                  {/* Grid columns */}
                  <div className="absolute inset-0 flex">
                    {days.map((iso) => {
                      const isToday = iso === today;
                      const isWeekendDay = isWeekend(iso);
                      const isSundayCol = isSunday(iso);
                      const cellBg = isToday ? "bg-rust/5" : isWeekendDay ? "bg-fog/15" : "";
                      const cellBorder = isSundayCol ? "border-r-2 border-fog" : "border-r border-fog/40";
                      return (
                        <div
                          key={iso}
                          className={`shrink-0 ${cellBorder} ${cellBg}`}
                          style={{ width: DAY_WIDTH }}
                        />
                      );
                    })}
                  </div>

                  {/* Vehicle blocks (maintenance) */}
                  {vBlocks.map((blk) => {
                    const startIdx = Math.max(0, dayDiff(range.startIso, blk.startDateIso));
                    const endIdx = Math.min(days.length - 1, dayDiff(range.startIso, blk.endDateIso));
                    if (endIdx < 0 || startIdx >= days.length) return null;
                    const width = (endIdx - startIdx + 1) * DAY_WIDTH;
                    return (
                      <div
                        key={blk.id}
                        className={`absolute flex items-center justify-center rounded-sm border border-stone px-2 text-[10px] ${BLOCKED_BG}`}
                        style={{
                          left: startIdx * DAY_WIDTH + 2,
                          width: width - 4,
                          top: 2,
                          height: rowHeight - 4,
                        }}
                        title={blk.reason}
                      >
                        <span className="truncate">{blk.reason}</span>
                      </div>
                    );
                  })}

                  {/* Bookings - laid out in lanes */}
                  {layout.items.map((item) => {
                    const b = item.booking;
                    const width = (item.endIdx - item.startIdx + 1) * DAY_WIDTH;
                    const colorClass = STATUS_COLORS[b.status] ?? "bg-fog border-stone text-ink";
                    const isDragging = dragging?.id === b.id;
                    const canDrag = canWrite && (b.status === "Reserved" || b.status === "Confirmed");
                    const balanceDue = b.paymentStatus === "deposit_paid"
                      ? Math.max(0, b.totalAmount - b.paidAmount)
                      : 0;

                    const tooltipLines: string[] = [
                      `${b.reference} - ${b.customerName}`,
                      `Status: ${b.status}${b.paymentStatus === "deposit_paid" ? " (deposit paid)" : b.paymentStatus === "paid_full" ? " (paid)" : ""}`,
                      `Pickup: ${formatDate(b.pickupDateIso)}${b.pickupTime ? ` at ${b.pickupTime}` : ""}`,
                      `Return: ${formatDate(b.returnDateIso)}${b.returnTime ? ` at ${b.returnTime}` : ""}`,
                      `Total: ${formatNZD(b.totalAmount)}`,
                    ];
                    if (b.paidAmount > 0 && b.paidAmount < b.totalAmount) {
                      tooltipLines.push(`Paid: ${formatNZD(b.paidAmount)}`);
                    }
                    if (balanceDue > 0) {
                      tooltipLines.push(`Balance due: ${formatNZD(balanceDue)}`);
                    }
                    if (b.refundedAmount > 0) {
                      tooltipLines.push(`Refunded: ${formatNZD(b.refundedAmount)}`);
                    }
                    const tooltip = tooltipLines.join("\n");

                    return (
                      <div
                        key={b.id}
                        draggable={canDrag}
                        onDragStart={() => onDragStart(b)}
                        onDragEnd={onDragEnd}
                        className={`absolute flex flex-col justify-center overflow-hidden rounded-sm border px-2 text-[11px] leading-tight ${colorClass} ${
                          canDrag ? "cursor-grab active:cursor-grabbing" : ""
                        } ${isDragging ? "opacity-30" : "hover:brightness-110"}`}
                        style={{
                          left: item.startIdx * DAY_WIDTH + 2,
                          width: width - 4,
                          top: item.lane * LANE_HEIGHT + 2,
                          height: BLOCK_HEIGHT,
                        }}
                        title={tooltip}
                      >
                        <Link
                          href={`/admin/bookings/${b.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            if (draggingRef.current) e.preventDefault();
                          }}
                          className="block"
                        >
                          <p className="price-mono font-medium truncate">{b.reference}</p>
                          <p className="price-mono text-[11px] opacity-85 truncate">{formatNZD(b.totalAmount)}</p>
                        </Link>
                      </div>
                    );
                  })}

                  {/* Drop indicator */}
                  {dragging && dropDate && dragging.vehicleId === v.id && (() => {
                    const dropIdx = dayDiff(range.startIso, dropDate);
                    if (dropIdx < 0 || dropIdx >= days.length) return null;
                    const delta = dayDiff(dragging.pickupDateIso, dropDate);
                    const newStartIdx = Math.max(0, dayDiff(range.startIso, addDays(dragging.pickupDateIso, delta)));
                    const newEndIdx = Math.min(days.length - 1, dayDiff(range.startIso, addDays(dragging.returnDateIso, delta)));
                    if (newEndIdx < 0 || newStartIdx >= days.length) return null;
                    const width = (newEndIdx - newStartIdx + 1) * DAY_WIDTH;
                    return (
                      <div
                        className="pointer-events-none absolute rounded-sm border-2 border-dashed border-rust bg-rust/10"
                        style={{
                          left: newStartIdx * DAY_WIDTH + 2,
                          width: width - 4,
                          top: 2,
                          height: rowHeight - 4,
                        }}
                      />
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-stone">
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-[#1D3629] bg-[#2A4D3A]" /> Confirmed</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-[#983F1D] bg-[#B8542A]" /> Hired</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-[#781D1E] bg-[#9E2A2B] ring-2 ring-[#9E2A2B]/30" /> Overdue</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-[#B8851F] bg-[#D9A22A]" /> Reserved</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-[#B0A89C] bg-[#D6D2C7]" /> Returned</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-[#C8C2B5] bg-[#E8E5DD]" /> Closed</span>
        <span className="flex items-center gap-1"><span className={`inline-block h-3 w-3 rounded-sm border border-stone ${BLOCKED_BG}`} /> Blocked</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-fog bg-fog/30" /> Weekend</span>
        <span className="text-stone/70">Drafts and cancelled bookings are not shown.</span>
        <span className="ml-auto">{canWrite ? "Drag to reschedule. Click to open in new tab. Hover for details." : "Read-only - no dragging."}</span>
      </div>

      {/* Reschedule confirmation dialog */}
      {pendingDrop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-md rounded-sm border border-fog bg-white shadow-xl">
            <div className="border-b border-fog px-5 py-3">
              <h2 className="font-display text-lg font-semibold text-ink">Reschedule booking?</h2>
              <p className="mt-1 text-xs text-stone">
                <span className="price-mono">{pendingDrop.booking.reference}</span>
                {" - "}
                {pendingDrop.booking.customerName}
              </p>
            </div>

            <div className="space-y-3 p-5 text-sm">
              <div className="rounded-sm border border-fog bg-bone p-3">
                <p className="text-[11px] uppercase tracking-wide text-stone">Current</p>
                <p className="mt-1 text-ink">
                  <strong className="price-mono">{pendingDrop.booking.pickupDateIso}</strong>{" "}
                  {pendingDrop.booking.pickupTime ?? "(time not set)"}
                </p>
                <p className="text-ink">
                  <strong className="price-mono">{pendingDrop.booking.returnDateIso}</strong>{" "}
                  {pendingDrop.booking.returnTime ?? "(time not set)"}
                </p>
              </div>

              <div className={`rounded-sm border p-3 ${pendingDrop.sameDayWarning ? "border-error/40 bg-error/5" : "border-rust/40 bg-rust/5"}`}>
                <p className={`text-[11px] uppercase tracking-wide ${pendingDrop.sameDayWarning ? "text-error" : "text-rust"}`}>
                  New
                </p>
                <p className="mt-1 font-medium text-ink">
                  <strong className="price-mono">{pendingDrop.newPickup}</strong>{" "}
                  {pendingDrop.newPickupTime}
                </p>
                <p className="font-medium text-ink">
                  <strong className="price-mono">{pendingDrop.newReturn}</strong>{" "}
                  {pendingDrop.newReturnTime}
                </p>
                <p className="mt-1 text-xs text-stone">
                  {pendingDrop.delta > 0 ? `Moved +${pendingDrop.delta}` : `Moved ${pendingDrop.delta}`}
                  {" day"}
                  {Math.abs(pendingDrop.delta) === 1 ? "" : "s"}
                  {pendingDrop.sameDayWarning && " - same-day booking, times unknown"}
                </p>
              </div>

              <div className="rounded-sm border border-fog bg-white p-3 text-xs text-stone">
                <p>
                  <strong className="text-ink">Status:</strong> stays {pendingDrop.booking.status} (unchanged)
                </p>
                <p className="mt-1">
                  <strong className="text-ink">Vehicle:</strong> {pendingDrop.booking.vehicleId ? "unchanged" : "-"}
                </p>
                <p className="mt-1">
                  <strong className="text-ink">Total:</strong> {formatNZD(pendingDrop.booking.totalAmount)} (recomputed if duration changes)
                </p>
              </div>

              <p className="text-xs text-stone">
                Customer will receive a reschedule email with the new dates.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-fog px-5 py-3">
              <button
                type="button"
                onClick={cancelReschedule}
                disabled={pending}
                className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
              >
                Keep original dates
              </button>
              <button
                type="button"
                onClick={confirmReschedule}
                disabled={pending || pendingDrop.sameDayWarning}
                className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
              >
                {pending ? "Rescheduling..." : "Reschedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
