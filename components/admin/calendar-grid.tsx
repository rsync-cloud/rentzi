"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { CalendarVehicle, CalendarBooking, CalendarBlock } from "@/lib/admin/calendar-data";
import { rescheduleBooking } from "@/app/(admin)/admin/(shell)/calendar/actions";
import { formatNZD } from "@/lib/format";

const DAY_MS = 86_400_000;
const DAY_WIDTH = 68;
const ROW_HEIGHT = 56;
const HEADER_HEIGHT = 48;
const VEHICLE_COL_WIDTH = 180;

type Range = { startIso: string; days: number };

const STATUS_COLORS: Record<string, string> = {
  Reserved: "bg-warning/20 border-warning text-ink",
  Confirmed: "bg-info/20 border-info text-ink",
  Hired: "bg-success/25 border-success text-ink",
  Returned: "bg-fog border-stone text-ink",
  Closed: "bg-fog border-stone text-ink",
};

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

function dayLabel(iso: string): { dow: string; num: string; month: string } {
  const d = parseIso(iso);
  const dow = new Intl.DateTimeFormat("en-NZ", { weekday: "short", timeZone: "UTC" }).format(d);
  const num = String(d.getUTCDate());
  const month = new Intl.DateTimeFormat("en-NZ", { month: "short", timeZone: "UTC" }).format(d);
  return { dow, num, month };
}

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

  const days = useMemo(
    () => Array.from({ length: range.days }, (_, i) => addDays(range.startIso, i)),
    [range.startIso, range.days],
  );

  const rangeEndIso = days[days.length - 1];
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  function clamp(iso: string): string {
    if (iso < range.startIso) return range.startIso;
    if (iso > rangeEndIso) return rangeEndIso;
    return iso;
  }

  function bookingsForVehicle(vehicleId: string): CalendarBooking[] {
    return bookings.filter((b) => b.vehicleId === vehicleId);
  }

  function blocksForVehicle(vehicleId: string): CalendarBlock[] {
    return blocks.filter((b) => b.vehicleId === vehicleId);
  }

  function onDragStart(b: CalendarBooking) {
    setDragging(b);
    setError(null);
    setSuccess(null);
  }

  function onDragEnd() {
    setDragging(null);
    setDropDate(null);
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

    startTransition(async () => {
      const res = await rescheduleBooking({
        bookingId: dragging.id,
        newPickupDateIso: newPickup,
        newReturnDateIso: newReturn,
        newPickupTime: "09:00",
        newReturnTime: "09:00",
      });
      onDragEnd();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccess(`Rescheduled to ${newPickup} - ${newReturn}`);
      router.refresh();
    });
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
        <div style={{ width: totalWidth, minHeight: HEADER_HEIGHT + vehicles.length * ROW_HEIGHT }}>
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
              const isDropTarget = dropDate === iso;
              return (
                <div
                  key={iso}
                  className={`flex shrink-0 flex-col items-center justify-center border-r border-fog text-xs ${
                    isToday ? "bg-rust/10" : ""
                  } ${isDropTarget ? "bg-sage/30" : ""}`}
                  style={{ width: DAY_WIDTH }}
                >
                  <span className={`text-[10px] uppercase tracking-wider ${isToday ? "text-rust font-medium" : "text-stone"}`}>
                    {dow}
                  </span>
                  <span className={`price-mono ${isToday ? "text-rust" : "text-ink"}`}>{num}</span>
                  <span className="text-[9px] text-stone">{month}</span>
                </div>
              );
            })}
          </div>

          {/* Vehicle rows */}
          {vehicles.map((v, rowIdx) => {
            const vBookings = bookingsForVehicle(v.id);
            const vBlocks = blocksForVehicle(v.id);
            return (
              <div
                key={v.id}
                className="relative flex border-b border-fog"
                style={{ height: ROW_HEIGHT }}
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
                    {days.map((iso) => (
                      <div
                        key={iso}
                        className={`shrink-0 border-r border-fog/40 ${iso === today ? "bg-rust/5" : ""}`}
                        style={{ width: DAY_WIDTH }}
                      />
                    ))}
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
                        className="absolute top-1 flex items-center justify-center rounded-sm border border-stone bg-ink/80 px-2 text-[10px] text-bone"
                        style={{
                          left: startIdx * DAY_WIDTH + 2,
                          width: width - 4,
                          height: ROW_HEIGHT - 8,
                        }}
                        title={blk.reason}
                      >
                        <span className="truncate">{blk.reason}</span>
                      </div>
                    );
                  })}

                  {/* Bookings */}
                  {vBookings.map((b) => {
                    const startIdx = Math.max(0, dayDiff(range.startIso, b.pickupDateIso));
                    const endIdx = Math.min(days.length - 1, dayDiff(range.startIso, b.returnDateIso));
                    if (endIdx < 0 || startIdx >= days.length) return null;
                    const width = (endIdx - startIdx + 1) * DAY_WIDTH;
                    const colorClass = STATUS_COLORS[b.status] ?? "bg-fog border-stone text-ink";
                    const isDragging = dragging?.id === b.id;
                    const canDrag = canWrite && (b.status === "Reserved" || b.status === "Confirmed");
                    return (
                      <div
                        key={b.id}
                        draggable={canDrag}
                        onDragStart={() => onDragStart(b)}
                        onDragEnd={onDragEnd}
                        className={`absolute top-1 flex flex-col justify-center overflow-hidden rounded-sm border px-2 text-[11px] ${colorClass} ${
                          canDrag ? "cursor-grab active:cursor-grabbing" : ""
                        } ${isDragging ? "opacity-50" : "hover:opacity-90"}`}
                        style={{
                          left: startIdx * DAY_WIDTH + 2,
                          width: width - 4,
                          height: ROW_HEIGHT - 8,
                        }}
                        title={`${b.reference} - ${b.customerName}`}
                      >
                        <Link
                          href={`/admin/bookings/${b.id}`}
                          onClick={(e) => dragging && e.preventDefault()}
                          className="block truncate"
                        >
                          <p className="price-mono font-medium">{b.reference}</p>
                          <p className="truncate opacity-80">{b.customerName}</p>
                          <p className="price-mono text-[10px] opacity-70">{formatNZD(b.totalAmount)}</p>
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
                        className="pointer-events-none absolute top-1 rounded-sm border-2 border-dashed border-rust bg-rust/10"
                        style={{
                          left: newStartIdx * DAY_WIDTH + 2,
                          width: width - 4,
                          height: ROW_HEIGHT - 8,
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

      <div className="flex flex-wrap gap-3 text-[11px] text-stone">
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-info bg-info/20" /> Confirmed</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-success bg-success/25" /> Hired</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-warning bg-warning/20" /> Reserved</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-stone bg-fog" /> Returned</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-stone bg-ink/80" /> Blocked</span>
        <span className="ml-auto">{canWrite ? "Drag a booking block horizontally to reschedule." : "Read-only - no dragging."}</span>
      </div>
    </div>
  );
}
