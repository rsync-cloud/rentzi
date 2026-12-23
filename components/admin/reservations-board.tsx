"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatNZD } from "@/lib/format";
import { updateReservationScheduleAndVehicle } from "@/app/(admin)/admin/(shell)/reservations/actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";
import { TimePicker } from "@/components/customer/time-picker";
import type {
  ReservationVehicle,
  ReservationItem,
  ReservationBlock,
} from "@/lib/admin/reservations-data";

type Props = {
  vehicles: ReservationVehicle[];
  locations: { id: string; name: string }[];
  categories: { id: string; name: string; slug: string }[];
  reservations: ReservationItem[];
  blocks: ReservationBlock[];
  range: { startIso: string; endIso: string; days: number };
  todayIso: string;
  canWrite: boolean;
};

type PendingDragConfirm = {
  booking: ReservationItem;
  mode: "move" | "extend";
  oldVehicle: ReservationVehicle | undefined;
  newVehicle: ReservationVehicle | undefined;
  oldPickupIso: string;
  oldReturnIso: string;
  newPickupIso: string;
  newReturnIso: string;
  pickupTime: string;
  returnTime: string;
  oldDays: number;
  newDays: number;
  estimatedNewTotal: number;
};

const STATUS_BADGE: Record<string, string> = {
  Reserved: "border-amber-500 bg-amber-100 text-amber-950 font-semibold",
  Confirmed: "border-sky-600 bg-sky-100 text-sky-950 font-semibold",
  Hired: "border-emerald-600 bg-emerald-100 text-emerald-950 font-semibold",
  Overdue: "border-rose-600 bg-rose-100 text-rose-950 font-semibold",
  Returned: "border-slate-500 bg-slate-200 text-slate-900 font-semibold",
  Closed: "border-slate-500 bg-slate-200 text-slate-900 font-semibold",
  Cancelled: "border-rose-400 bg-rose-50 text-rose-800 line-through",
};

const BAR_STYLE: Record<string, string> = {
  Reserved: "border-amber-500 bg-amber-200/90 text-amber-950 hover:bg-amber-300/90",
  Confirmed: "border-sky-600 bg-sky-200/90 text-sky-950 hover:bg-sky-300/90",
  Hired: "border-emerald-600 bg-emerald-200/95 text-emerald-950 hover:bg-emerald-300/95",
  Overdue: "border-rose-600 bg-rose-200/95 text-rose-950 hover:bg-rose-300/95",
  Returned: "border-slate-500 bg-slate-200 text-slate-900 hover:bg-slate-300",
  Closed: "border-slate-500 bg-slate-200 text-slate-900 hover:bg-slate-300",
  Cancelled: "border-rose-400 bg-rose-100 text-rose-800 line-through",
};

const LEGEND_ITEMS = [
  { key: "Reserved", label: "Reserved", swatch: "border-amber-600 bg-amber-300" },
  { key: "Confirmed", label: "Confirmed", swatch: "border-sky-700 bg-sky-300" },
  { key: "Hired", label: "Hired", swatch: "border-emerald-700 bg-emerald-300" },
  { key: "Overdue", label: "Overdue", swatch: "border-rose-700 bg-rose-300" },
  { key: "Returned", label: "Past / Returned", swatch: "border-slate-600 bg-slate-300" },
] as const;

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function diffDaysIso(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const msA = Date.UTC(ay, am - 1, ad);
  const msB = Date.UTC(by, bm - 1, bd);
  return Math.round((msB - msA) / 86_400_000);
}

function clampSpanDays(startIso: string, endIso: string): number {
  const span = diffDaysIso(startIso, endIso) + 1;
  return Math.max(1, Math.min(90, span));
}

function formatShortDay(iso: string): { dow: string; day: string; month: string; isWeekend: boolean } {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dowIdx = dt.getUTCDay();
  const dows = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return {
    dow: dows[dowIdx],
    day: String(d).padStart(2, "0"),
    month: months[m - 1],
    isWeekend: dowIdx === 0 || dowIdx === 6,
  };
}

export function ReservationsBoard({
  vehicles,
  locations,
  categories,
  reservations,
  blocks,
  range,
  todayIso,
  canWrite,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [viewMode, setViewMode] = useState<"timeline" | "schedule" | "date_check">("timeline");
  const [lifecycleFilter, setLifecycleFilter] = useState<
    "all" | "upcoming" | "active" | "overdue" | "past"
  >("all");
  const [highlightedStatus, setHighlightedStatus] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [inspectDate, setInspectDate] = useState(todayIso);

  const [dragState, setDragState] = useState<{
    booking: ReservationItem;
    mode: "move" | "extend";
  } | null>(null);
  const [hoverTarget, setHoverTarget] = useState<{ vehicleId: string; dateIso: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingDragConfirm | null>(null);

  const [selectedBooking, setSelectedBooking] = useState<ReservationItem | null>(null);
  const [editVehicleId, setEditVehicleId] = useState("");
  const [editPickupDate, setEditPickupDate] = useState("");
  const [editPickupTime, setEditPickupTime] = useState("09:00");
  const [editReturnDate, setEditReturnDate] = useState("");
  const [editReturnTime, setEditReturnTime] = useState("09:00");
  const [editPickupLocId, setEditPickupLocId] = useState("");
  const [editReturnLocId, setEditReturnLocId] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [recalcPricing, setRecalcPricing] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const sortedVehicles = useMemo(
    () =>
      [...vehicles].sort((a, b) => {
        const byMake = a.make.localeCompare(b.make, undefined, { sensitivity: "base" });
        if (byMake !== 0) return byMake;
        const byModel = a.model.localeCompare(b.model, undefined, { sensitivity: "base" });
        if (byModel !== 0) return byModel;
        return a.rego.localeCompare(b.rego, undefined, { sensitivity: "base" });
      }),
    [vehicles],
  );

  const locationOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "All locations" },
      ...locations.map((l) => ({ value: l.name, label: l.name })),
    ],
    [locations],
  );

  const categoryOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "All categories" },
      ...categories.map((c) => ({ value: c.slug, label: c.name })),
    ],
    [categories],
  );

  const inspectorVehicleOptions: DropdownOption[] = useMemo(
    () =>
      sortedVehicles.map((v) => ({
        value: v.id,
        label: `${v.make} ${v.model} (${v.rego}) - ${formatNZD(v.dailyRate)}/d`,
      })),
    [sortedVehicles],
  );

  const inspectorLocationOptions: DropdownOption[] = useMemo(
    () => locations.map((l) => ({ value: l.id, label: l.name })),
    [locations],
  );

  const dayColumns = useMemo(() => {
    const count = clampSpanDays(range.startIso, range.endIso);
    return Array.from({ length: count }, (_, idx) => addDaysIso(range.startIso, idx));
  }, [range.startIso, range.endIso]);

  const rangeEndIso = dayColumns[dayColumns.length - 1] ?? range.endIso;

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedVehicles.filter((v) => {
      if (locationFilter && v.locationName !== locationFilter) return false;
      if (categoryFilter && v.categorySlug !== categoryFilter) return false;
      if (!q) return true;
      const vehicleMatch =
        v.rego.toLowerCase().includes(q) ||
        `${v.make} ${v.model}`.toLowerCase().includes(q) ||
        v.categoryName.toLowerCase().includes(q);
      const hasMatchingRes = reservations.some(
        (r) =>
          r.vehicleId === v.id &&
          (r.reference.toLowerCase().includes(q) ||
            r.customerName.toLowerCase().includes(q) ||
            (r.customerEmail && r.customerEmail.toLowerCase().includes(q)) ||
            (r.customerPhone && r.customerPhone.toLowerCase().includes(q))),
      );
      return vehicleMatch || hasMatchingRes;
    });
  }, [sortedVehicles, locationFilter, categoryFilter, search, reservations]);

  const filteredReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations.filter((r) => {
      if (lifecycleFilter !== "all" && r.lifecycle !== lifecycleFilter) return false;
      if (highlightedStatus && r.status !== highlightedStatus) return false;
      if (
        locationFilter &&
        r.pickupLocationName !== locationFilter &&
        r.returnLocationName !== locationFilter
      ) {
        return false;
      }
      if (categoryFilter) {
        const veh = sortedVehicles.find((v) => v.id === r.vehicleId);
        if (veh && veh.categorySlug !== categoryFilter) return false;
      }
      if (!q) return true;
      return (
        r.reference.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        (r.customerEmail && r.customerEmail.toLowerCase().includes(q)) ||
        (r.customerPhone && r.customerPhone.toLowerCase().includes(q)) ||
        (r.vehicleRego && r.vehicleRego.toLowerCase().includes(q)) ||
        r.vehicleName.toLowerCase().includes(q)
      );
    });
  }, [reservations, lifecycleFilter, highlightedStatus, locationFilter, categoryFilter, search, sortedVehicles]);

  const counts = useMemo(() => {
    return {
      all: reservations.filter((r) => r.lifecycle !== "cancelled").length,
      upcoming: reservations.filter((r) => r.lifecycle === "upcoming").length,
      active: reservations.filter((r) => r.lifecycle === "active").length,
      overdue: reservations.filter((r) => r.lifecycle === "overdue").length,
      past: reservations.filter((r) => r.lifecycle === "past").length,
    };
  }, [reservations]);

  const dateCheckSummary = useMemo(() => {
    const activeOnDate = filteredReservations.filter(
      (r) =>
        r.status !== "Cancelled" &&
        r.pickupDateIso <= inspectDate &&
        r.returnDateIso >= inspectDate,
    );
    const bookedVehicleIds = new Set(activeOnDate.map((r) => r.vehicleId).filter(Boolean));
    const blockedVehicleIds = new Set(
      blocks
        .filter((b) => b.startDateIso <= inspectDate && b.endDateIso >= inspectDate)
        .map((b) => b.vehicleId),
    );
    const freeVehicles = filteredVehicles.filter(
      (v) => !bookedVehicleIds.has(v.id) && !blockedVehicleIds.has(v.id),
    );
    return { activeOnDate, freeVehicles, blockedVehicleIds };
  }, [filteredReservations, filteredVehicles, blocks, inspectDate]);

  function openInspector(r: ReservationItem) {
    setSelectedBooking(r);
    setEditVehicleId(r.vehicleId ?? sortedVehicles[0]?.id ?? "");
    setEditPickupDate(r.pickupDateIso);
    setEditPickupTime(r.pickupTime);
    setEditReturnDate(r.returnDateIso);
    setEditReturnTime(r.returnTime);
    setEditPickupLocId(r.pickupLocationId);
    setEditReturnLocId(r.returnLocationId);
    setEditNotes(r.notesInternal ?? "");
    setRecalcPricing(true);
    setFeedback(null);
  }

  function handleSaveInspector(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBooking) return;
    if (`${editReturnDate}T${editReturnTime}` <= `${editPickupDate}T${editPickupTime}`) {
      setFeedback({ type: "err", text: "Return date and time must be after pickup." });
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await updateReservationScheduleAndVehicle({
        bookingId: selectedBooking.id,
        vehicleId: editVehicleId,
        pickupLocationId: editPickupLocId,
        returnLocationId: editReturnLocId,
        pickupDateIso: editPickupDate,
        pickupTime: editPickupTime,
        returnDateIso: editReturnDate,
        returnTime: editReturnTime,
        recalculatePricing: recalcPricing,
        notesInternal: editNotes,
      });
      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      setFeedback({ type: "ok", text: `Updated reservation (${formatNZD(res.totalAmount)}).` });
      router.refresh();
    });
  }

  function handleDropOnCell(targetVehicleId: string, targetDateIso: string) {
    if (!dragState || !canWrite) return;
    const { booking, mode } = dragState;
    setDragState(null);
    setHoverTarget(null);

    const oldVehicle = sortedVehicles.find((v) => v.id === booking.vehicleId);
    const newVehicle =
      mode === "extend"
        ? oldVehicle
        : sortedVehicles.find((v) => v.id === targetVehicleId) ?? oldVehicle;

    if (mode === "extend") {
      if (targetDateIso < booking.pickupDateIso) {
        setFeedback({ type: "err", text: "Return date cannot be earlier than pickup date." });
        return;
      }
      if (targetDateIso === booking.returnDateIso) return;

      const newDays = Math.max(1, diffDaysIso(booking.pickupDateIso, targetDateIso) || 1);
      const rateForCalc = newVehicle?.dailyRate ?? 0;
      const estimatedNewTotal =
        rateForCalc > 0
          ? rateForCalc * newDays + Math.max(0, booking.totalAmount - booking.days * rateForCalc)
          : booking.totalAmount;

      setPendingConfirm({
        booking,
        mode: "extend",
        oldVehicle,
        newVehicle,
        oldPickupIso: booking.pickupDateIso,
        oldReturnIso: booking.returnDateIso,
        newPickupIso: booking.pickupDateIso,
        newReturnIso: targetDateIso,
        pickupTime: booking.pickupTime,
        returnTime: booking.returnTime,
        oldDays: booking.days,
        newDays,
        estimatedNewTotal,
      });
      return;
    }

    const spanDays = Math.max(0, diffDaysIso(booking.pickupDateIso, booking.returnDateIso));
    const newPickupIso = targetDateIso;
    const newReturnIso = addDaysIso(targetDateIso, spanDays);

    if (newPickupIso === booking.pickupDateIso && targetVehicleId === booking.vehicleId) {
      return;
    }

    const newDays = Math.max(1, diffDaysIso(newPickupIso, newReturnIso) || booking.days || 1);
    const rateForCalc = newVehicle?.dailyRate ?? 0;
    const estimatedNewTotal =
      rateForCalc > 0
        ? rateForCalc * newDays + Math.max(0, booking.totalAmount - booking.days * rateForCalc)
        : booking.totalAmount;

    setPendingConfirm({
      booking,
      mode: "move",
      oldVehicle,
      newVehicle,
      oldPickupIso: booking.pickupDateIso,
      oldReturnIso: booking.returnDateIso,
      newPickupIso,
      newReturnIso,
      pickupTime: booking.pickupTime,
      returnTime: booking.returnTime,
      oldDays: booking.days,
      newDays,
      estimatedNewTotal,
    });
  }

  function confirmDraggedUpdate() {
    if (!pendingConfirm) return;
    const item = pendingConfirm;
    setPendingConfirm(null);
    setFeedback(null);

    startTransition(async () => {
      const res = await updateReservationScheduleAndVehicle({
        bookingId: item.booking.id,
        vehicleId: item.newVehicle?.id ?? item.booking.vehicleId ?? "",
        pickupDateIso: item.newPickupIso,
        pickupTime: item.pickupTime,
        returnDateIso: item.newReturnIso,
        returnTime: item.returnTime,
        recalculatePricing: true,
        reason:
          item.mode === "extend"
            ? `Extended return date to ${item.newReturnIso} via Reservations timeline`
            : `Moved reservation to ${item.newPickupIso} - ${item.newReturnIso} via Reservations timeline`,
      });
      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      setFeedback({
        type: "ok",
        text: `${item.booking.reference} updated (${item.newPickupIso} -> ${item.newReturnIso}, ${formatNZD(res.totalAmount)}).`,
      });
      router.refresh();
    });
  }

  function applyDateRange(newStart: string, newEnd: string) {
    const safeStart = /^\d{4}-\d{2}-\d{2}$/.test(newStart) ? newStart : range.startIso;
    let safeEnd = /^\d{4}-\d{2}-\d{2}$/.test(newEnd) ? newEnd : safeStart;
    if (safeEnd < safeStart) safeEnd = safeStart;
    const span = clampSpanDays(safeStart, safeEnd);
    const params = new URLSearchParams();
    params.set("start", safeStart);
    params.set("end", safeEnd);
    params.set("days", String(span));
    router.push(`/admin/reservations?${params.toString()}`);
  }

  function applyPresetDays(presetDays: number) {
    const start = range.startIso;
    const end = addDaysIso(start, presetDays - 1);
    applyDateRange(start, end);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <StatFilterCard
          label="All Active & Planned"
          tooltip="All non-cancelled bookings in the selected date window (excludes Cancelled; header total includes Cancelled)."
          count={counts.all}
          active={lifecycleFilter === "all"}
          onClick={() => setLifecycleFilter("all")}
        />
        <StatFilterCard
          label="Upcoming (Reserved / Confirmed)"
          tooltip="Bookings in Reserved, Confirmed, or non-cancelled planned states not yet Hired or past return."
          count={counts.upcoming}
          active={lifecycleFilter === "upcoming"}
          accent="text-sky-800"
          onClick={() => setLifecycleFilter("upcoming")}
        />
        <StatFilterCard
          label="Currently On Hire"
          tooltip="Vehicles currently checked out (status Hired) and still within their scheduled return time."
          count={counts.active}
          active={lifecycleFilter === "active"}
          accent="text-emerald-800"
          onClick={() => setLifecycleFilter("active")}
        />
        <StatFilterCard
          label="Overdue Returns"
          tooltip="Active Hired bookings whose scheduled returnDate is in the past (Pacific/Auckland)."
          count={counts.overdue}
          active={lifecycleFilter === "overdue"}
          accent="text-rose-800"
          onClick={() => setLifecycleFilter("overdue")}
        />
        <StatFilterCard
          label="Past (Returned / Closed)"
          tooltip="Completed bookings with status Returned or Closed inside the selected date window."
          count={counts.past}
          active={lifecycleFilter === "past"}
          accent="text-slate-700"
          onClick={() => setLifecycleFilter("past")}
        />
      </div>

      <div className="space-y-3.5 rounded-2xl border border-fog bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-fog bg-bone p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                viewMode === "timeline" ? "bg-bush text-bone" : "text-stone hover:text-ink"
              }`}
            >
              Fleet Timeline
            </button>
            <button
              type="button"
              onClick={() => setViewMode("date_check")}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                viewMode === "date_check" ? "bg-bush text-bone" : "text-stone hover:text-ink"
              }`}
            >
              Date Inspector
            </button>
            <button
              type="button"
              onClick={() => setViewMode("schedule")}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                viewMode === "schedule" ? "bg-bush text-bone" : "text-stone hover:text-ink"
              }`}
            >
              Schedule List ({filteredReservations.length})
            </button>
          </div>

          {viewMode === "timeline" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-fog bg-bone p-1 text-xs">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => applyPresetDays(d)}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                      range.days === d ? "bg-rust text-white" : "text-stone hover:text-ink"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
              <div className="w-40 min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
                <DatePicker
                  value={range.startIso}
                  onChange={(v) => v && applyDateRange(v, addDaysIso(v, range.days - 1))}
                  mode="pickup"
                  ariaLabel="Range start date"
                  placeholder="Start date"
                />
              </div>
              <span className="text-xs font-medium text-stone">to</span>
              <div className="w-40 min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
                <DatePicker
                  value={rangeEndIso}
                  onChange={(v) => v && applyDateRange(range.startIso, v)}
                  mode="return"
                  rangeStartIso={range.startIso}
                  fallbackViewIso={range.startIso}
                  ariaLabel="Range end date"
                  placeholder="End date"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  applyDateRange(
                    addDaysIso(range.startIso, -range.days),
                    addDaysIso(rangeEndIso, -range.days),
                  )
                }
                className="rounded-xl border border-fog px-3 py-1.5 text-xs font-medium text-ink hover:border-stone"
              >
                &larr; Prev
              </button>
              <button
                type="button"
                onClick={() => applyDateRange(todayIso, addDaysIso(todayIso, range.days - 1))}
                className="rounded-xl border border-ink px-3 py-1.5 text-xs font-semibold text-ink hover:bg-ink hover:text-bone"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  applyDateRange(
                    addDaysIso(range.startIso, range.days),
                    addDaysIso(rangeEndIso, range.days),
                  )
                }
                className="rounded-xl border border-fog px-3 py-1.5 text-xs font-medium text-ink hover:border-stone"
              >
                Next &rarr;
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-[1fr_220px_220px_auto]">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, reference (FD...), email, phone, or rego..."
            className="h-10 w-full rounded-xl border border-fog bg-bone px-3.5 text-sm leading-none"
          />
          <div className="min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0"><CustomDropdown
            value={locationFilter}
            onChange={setLocationFilter}
            options={locationOptions}
            ariaLabel="Filter by location"
            placeholder="All locations"
            showLocationPin /></div>
          <div className="min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0"><CustomDropdown
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={categoryOptions}
            ariaLabel="Filter by category"
            placeholder="All categories" /></div>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setLocationFilter("");
              setCategoryFilter("");
              setLifecycleFilter("all");
              setHighlightedStatus(null);
            }}
            className="inline-flex h-10 items-center rounded-xl border border-fog px-3.5 text-xs font-medium text-stone hover:border-stone hover:text-ink"
          >
            Reset
          </button>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium ${
              feedback.type === "ok"
                ? "border-emerald-500 bg-emerald-100 text-emerald-950"
                : "border-rose-500 bg-rose-100 text-rose-950"
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="ml-3 underline">
              Dismiss
            </button>
          </div>
        )}
      </div>

      {viewMode === "timeline" && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-xs">
            <p className="text-stone">
              {canWrite
                ? "Drag a bar to move dates/vehicle or drag its right edge to extend return date."
                : "Read-only view: Click any reservation bar to inspect booking and customer details."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {LEGEND_ITEMS.map((item) => {
                const isSelected = highlightedStatus === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setHighlightedStatus((prev) => (prev === item.key ? null : item.key))
                    }
                    title={`Click to ${isSelected ? "clear filter for" : "filter by"} ${item.label}`}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      isSelected
                        ? "border-ink bg-ink text-white shadow-2xs"
                        : "border-fog bg-white text-ink hover:border-stone"
                    }`}
                  >
                    <span className={`h-3 w-3 rounded-xs border ${item.swatch}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-fog bg-white shadow-2xs">
            <div className="min-w-[920px]">
              <div
                className="grid border-b border-fog bg-bone/80"
                style={{
                  gridTemplateColumns: `240px repeat(${dayColumns.length}, minmax(48px, 1fr))`,
                }}
              >
                <div className="sticky left-0 z-10 border-r border-fog bg-bone px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-stone">
                  Vehicle A-Z ({filteredVehicles.length})
                </div>
                {dayColumns.map((iso) => {
                  const d = formatShortDay(iso);
                  const isToday = iso === todayIso;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => {
                        setInspectDate(iso);
                        setViewMode("date_check");
                      }}
                      title={`Inspect all bookings on ${iso}`}
                      className={`border-r border-fog/60 px-1 py-1.5 text-center transition-colors hover:bg-white ${
                        isToday
                          ? "bg-rust/15 font-bold text-rust"
                          : d.isWeekend
                          ? "bg-fog/40 text-stone"
                          : "text-ink"
                      }`}
                    >
                      <span className="block text-[10px] uppercase">{d.dow}</span>
                      <span className="price-mono text-xs">{d.day}</span>
                      <span className="block text-[9px] text-stone">{d.month}</span>
                    </button>
                  );
                })}
              </div>

              {filteredVehicles.length === 0 ? (
                <p className="p-8 text-center text-sm text-stone">
                  No vehicles match your current search or location/category filters.
                </p>
              ) : (
                <div className="divide-y divide-fog">
                  {filteredVehicles.map((v) => {
                    const rowReservations = filteredReservations.filter(
                      (r) =>
                        r.vehicleId === v.id &&
                        r.status !== "Cancelled" &&
                        r.pickupDateIso <= rangeEndIso &&
                        r.returnDateIso >= range.startIso,
                    );
                    const rowBlocks = blocks.filter(
                      (b) =>
                        b.vehicleId === v.id &&
                        b.startDateIso <= rangeEndIso &&
                        b.endDateIso >= range.startIso,
                    );

                    return (
                      <div
                        key={v.id}
                        className="relative grid min-h-[62px] hover:bg-bone/20"
                        style={{
                          gridTemplateColumns: `240px repeat(${dayColumns.length}, minmax(48px, 1fr))`,
                        }}
                      >
                        <div className="sticky left-0 z-10 flex flex-col justify-center border-r border-fog bg-white px-3 py-2">
                          <div className="flex items-center justify-between gap-1">
                            <Link
                              href={`/admin/vehicles/${v.id}`}
                              className="truncate text-xs font-semibold text-ink hover:text-rust"
                            >
                              {v.make} {v.model}
                            </Link>
                            <span className="price-mono shrink-0 text-[11px] font-medium text-ink">
                              {formatNZD(v.dailyRate)}/d
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-stone">
                            <span className="price-mono font-medium text-ink">{v.rego}</span> - {v.categoryName} - {v.locationName}
                          </p>
                        </div>

                        {dayColumns.map((iso) => {
                          const d = formatShortDay(iso);
                          const isToday = iso === todayIso;
                          const isDropHover =
                            hoverTarget?.vehicleId === v.id && hoverTarget?.dateIso === iso;
                          return (
                            <div
                              key={iso}
                              onDragOver={(e) => {
                                if (!dragState || !canWrite) return;
                                e.preventDefault();
                                if (
                                  hoverTarget?.vehicleId !== v.id ||
                                  hoverTarget?.dateIso !== iso
                                ) {
                                  setHoverTarget({ vehicleId: v.id, dateIso: iso });
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                handleDropOnCell(v.id, iso);
                              }}
                              className={`border-r border-fog/50 transition-colors ${
                                isDropHover
                                  ? "bg-rust/20 ring-1 ring-inset ring-rust/50"
                                  : isToday
                                  ? "bg-rust/5"
                                  : d.isWeekend
                                  ? "bg-bone/50"
                                  : ""
                              }`}
                            />
                          );
                        })}

                        {rowBlocks.map((blk) => {
                          const clampedStart =
                            blk.startDateIso < range.startIso ? range.startIso : blk.startDateIso;
                          const clampedEnd =
                            blk.endDateIso > rangeEndIso ? rangeEndIso : blk.endDateIso;
                          const startIdx = Math.max(0, diffDaysIso(range.startIso, clampedStart));
                          const endIdx = Math.min(
                            dayColumns.length - 1,
                            diffDaysIso(range.startIso, clampedEnd),
                          );
                          const span = Math.max(1, endIdx - startIdx + 1);
                          const leftPct = (startIdx / dayColumns.length) * 100;
                          const widthPct = (span / dayColumns.length) * 100;

                          return (
                            <div
                              key={blk.id}
                              style={{
                                left: `calc(240px + (100% - 240px) * ${leftPct / 100})`,
                                width: `calc((100% - 240px) * ${widthPct / 100})`,
                              }}
                              title={`Maintenance Block: ${blk.reason} (${blk.startDateIso} to ${blk.endDateIso})`}
                              className="pointer-events-none absolute top-1 bottom-1 flex items-center overflow-hidden rounded-lg border border-dashed border-zinc-600 bg-zinc-200/85 px-2 text-[10px] font-semibold text-zinc-900"
                            >
                              <span className="truncate">Blocked: {blk.reason}</span>
                            </div>
                          );
                        })}

                        {rowReservations.map((r) => {
                          const clampedStart =
                            r.pickupDateIso < range.startIso ? range.startIso : r.pickupDateIso;
                          const clampedEnd =
                            r.returnDateIso > rangeEndIso ? rangeEndIso : r.returnDateIso;
                          const startIdx = Math.max(0, diffDaysIso(range.startIso, clampedStart));
                          const endIdx = Math.min(
                            dayColumns.length - 1,
                            diffDaysIso(range.startIso, clampedEnd),
                          );
                          const span = Math.max(1, endIdx - startIdx + 1);
                          const leftPct = (startIdx / dayColumns.length) * 100;
                          const widthPct = (span / dayColumns.length) * 100;

                          const canMove =
                            canWrite && (r.rawStatus === "Reserved" || r.rawStatus === "Confirmed");
                          const canExtend =
                            canWrite &&
                            (r.rawStatus === "Reserved" ||
                              r.rawStatus === "Confirmed" ||
                              r.rawStatus === "Hired");

                          return (
                            <div
                              key={r.id}
                              draggable={canMove}
                              onDragStart={(e) => {
                                e.stopPropagation();
                                setDragState({ booking: r, mode: "move" });
                              }}
                              onDragEnd={() => {
                                setDragState(null);
                                setHoverTarget(null);
                              }}
                              onClick={() => openInspector(r)}
                              style={{
                                left: `calc(240px + (100% - 240px) * ${leftPct / 100} + 2px)`,
                                width: `calc((100% - 240px) * ${widthPct / 100} - 4px)`,
                              }}
                              title={[
                                `${r.reference} - ${r.customerName} (${r.status})`,
                                `Pickup: ${r.pickupDateLabel} ${r.pickupTime}`,
                                `Return: ${r.returnDateLabel} ${r.returnTime}`,
                                `Total: ${formatNZD(r.totalAmount)}`,
                                r.paidAmount > 0 ? `Paid: ${formatNZD(r.paidAmount)}` : null,
                                r.paymentStatus === "deposit_paid" && r.totalAmount > r.paidAmount
                                  ? `Balance due: ${formatNZD(r.totalAmount - r.paidAmount)}`
                                  : null,
                                r.refundedAmount > 0 ? `Refunded: ${formatNZD(r.refundedAmount)}` : null,
                                "Click to inspect or modify",
                              ]
                                .filter(Boolean)
                                .join("\n")}
                              className={`group absolute top-1.5 bottom-1.5 z-10 flex cursor-pointer items-center justify-between overflow-hidden rounded-lg border px-2 text-left text-xs shadow-2xs transition-all ${
                                BAR_STYLE[r.status] ?? BAR_STYLE.Confirmed
                              }`}
                            >
                              <div className="min-w-0 pr-2">
                                <p className="truncate font-semibold leading-tight">
                                  {r.customerName}
                                  <span className="ml-1.5 price-mono text-[10px] opacity-80">
                                    {r.reference}
                                  </span>
                                </p>
                                <p className="truncate text-[10px] font-medium opacity-85">
                                  {r.status} - {r.pickupTime}&rarr;{r.returnTime} ({r.days}d)
                                </p>
                              </div>

                              {canExtend && (
                                <div
                                  draggable
                                  onDragStart={(e) => {
                                    e.stopPropagation();
                                    setDragState({ booking: r, mode: "extend" });
                                  }}
                                  onDragEnd={() => {
                                    setDragState(null);
                                    setHoverTarget(null);
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  title="Drag right edge to extend return date"
                                  className="h-full w-2 shrink-0 cursor-ew-resize border-l border-current/30 opacity-65 hover:bg-current/20 hover:opacity-100"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {viewMode === "date_check" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fog bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-ink">Inspect Date:</span>
              <div className="w-44 min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
                <DatePicker
                  value={inspectDate}
                  onChange={(v) => v && setInspectDate(v)}
                  mode="pickup"
                  ariaLabel="Inspect date"
                  placeholder="Select date"
                />
              </div>
              <button
                type="button"
                onClick={() => setInspectDate(addDaysIso(inspectDate, -1))}
                className="rounded-xl border border-fog px-3 py-1.5 text-xs font-medium text-ink hover:border-stone"
              >
                &larr; Prev day
              </button>
              <button
                type="button"
                onClick={() => setInspectDate(todayIso)}
                className="rounded-xl border border-ink px-3 py-1.5 text-xs font-semibold text-ink hover:bg-ink hover:text-bone"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setInspectDate(addDaysIso(inspectDate, 1))}
                className="rounded-xl border border-fog px-3 py-1.5 text-xs font-medium text-ink hover:border-stone"
              >
                Next day &rarr;
              </button>
            </div>
            <div className="flex gap-4 text-xs">
              <span className="text-ink">
                <strong>{dateCheckSummary.activeOnDate.length}</strong> booked / on hire
              </span>
              <span className="font-semibold text-emerald-800">
                <strong>{dateCheckSummary.freeVehicles.length}</strong> available vehicles
              </span>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-fog bg-white">
              <div className="border-b border-fog px-4 py-3">
                <p className="eyebrow">BOOKED &amp; ON HIRE ON {inspectDate}</p>
              </div>
              {dateCheckSummary.activeOnDate.length === 0 ? (
                <p className="p-4 text-sm text-stone">No vehicles booked on {inspectDate}.</p>
              ) : (
                <ul className="divide-y divide-fog">
                  {dateCheckSummary.activeOnDate.map((r) => (
                    <li
                      key={r.id}
                      onClick={() => openInspector(r)}
                      className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-bone/50"
                    >
                      <div>
                        <p className="font-medium text-ink">
                          {r.customerName}{" "}
                          <span className="price-mono text-xs text-stone">({r.reference})</span>
                        </p>
                        <p className="text-xs text-stone">
                          {r.vehicleName} ({r.vehicleRego ?? "Unallocated"})
                        </p>
                        <p className="text-xs text-stone">
                          {r.pickupDateLabel} ({r.pickupTime}) &rarr; {r.returnDateLabel} ({r.returnTime})
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs ${
                          STATUS_BADGE[r.status] ?? STATUS_BADGE.Confirmed
                        }`}
                      >
                        {r.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-fog bg-white">
              <div className="flex items-center justify-between border-b border-fog px-4 py-3">
                <p className="eyebrow">AVAILABLE FLEET ON {inspectDate}</p>
                <Link href="/admin/bookings/new" className="text-xs font-semibold text-rust hover:underline">
                  + Book vehicle
                </Link>
              </div>
              {dateCheckSummary.freeVehicles.length === 0 ? (
                <p className="p-4 text-sm text-stone">
                  All filtered vehicles are booked or blocked on {inspectDate}.
                </p>
              ) : (
                <ul className="divide-y divide-fog">
                  {dateCheckSummary.freeVehicles.map((v) => (
                    <li key={v.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-ink">
                          {v.make} {v.model} <span className="price-mono text-xs text-stone">({v.rego})</span>
                        </p>
                        <p className="text-xs text-stone">
                          {v.categoryName} - {v.locationName}
                        </p>
                      </div>
                      <span className="price-mono text-xs font-semibold text-ink">
                        {formatNZD(v.dailyRate)}/day
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {viewMode === "schedule" && (
        <div className="overflow-x-auto rounded-2xl border border-fog bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog bg-bone/60 text-xs uppercase tracking-wider text-stone">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Pickup</th>
                <th className="px-4 py-3">Return</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog">
              {filteredReservations.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-stone">
                    No reservations match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredReservations.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => openInspector(r)}
                    className="cursor-pointer hover:bg-bone/50"
                  >
                    <td className="px-4 py-3 price-mono font-semibold text-rust">{r.reference}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{r.customerName}</p>
                      <p className="text-xs text-stone">{r.customerPhone || r.customerEmail || "-"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-ink">{r.vehicleName}</p>
                      <p className="price-mono text-xs text-stone">{r.vehicleRego ?? "Unallocated"}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-ink">{r.pickupDateLabel}</p>
                      <p className="text-stone">
                        {r.pickupTime} - {r.pickupLocationName}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-ink">{r.returnDateLabel}</p>
                      <p className="text-stone">
                        {r.returnTime} - {r.returnLocationName}
                      </p>
                    </td>
                    <td className="px-4 py-3 price-mono text-xs">{r.days}d</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-xs ${
                          STATUS_BADGE[r.status] ?? STATUS_BADGE.Confirmed
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right price-mono font-semibold text-ink">
                      {formatNZD(r.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInspector(r);
                        }}
                        className="text-xs font-semibold text-rust hover:underline"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {pendingConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-fog bg-white p-5 shadow-xl">
            <p className="eyebrow">
              {pendingConfirm.mode === "extend" ? "CONFIRM RETURN EXTENSION" : "CONFIRM SCHEDULE CHANGE"}
            </p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">
              {pendingConfirm.booking.reference} - {pendingConfirm.booking.customerName}
            </h3>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-fog bg-bone/50 p-3 text-xs">
                <p className="font-semibold uppercase tracking-wider text-stone">Previous</p>
                <p className="mt-1.5 text-ink">
                  Vehicle:{" "}
                  <span className="font-medium">
                    {pendingConfirm.oldVehicle
                      ? `${pendingConfirm.oldVehicle.make} ${pendingConfirm.oldVehicle.model} (${pendingConfirm.oldVehicle.rego})`
                      : pendingConfirm.booking.vehicleName}
                  </span>
                </p>
                <p className="mt-1 text-stone">
                  Pickup: <span className="font-medium text-ink">{pendingConfirm.oldPickupIso}</span> ({pendingConfirm.pickupTime})
                </p>
                <p className="text-stone">
                  Return: <span className="font-medium text-ink">{pendingConfirm.oldReturnIso}</span> ({pendingConfirm.returnTime})
                </p>
                <p className="mt-1 text-stone">
                  Duration: <span className="price-mono font-medium text-ink">{pendingConfirm.oldDays}d</span>
                </p>
                <p className="mt-1 text-stone">
                  Total: <span className="price-mono font-medium text-ink">{formatNZD(pendingConfirm.booking.totalAmount)}</span>
                </p>
              </div>

              <div className="rounded-xl border border-rust/40 bg-rust/5 p-3 text-xs">
                <p className="font-semibold uppercase tracking-wider text-rust">New</p>
                <p className="mt-1.5 text-ink">
                  Vehicle:{" "}
                  <span className="font-medium">
                    {pendingConfirm.newVehicle
                      ? `${pendingConfirm.newVehicle.make} ${pendingConfirm.newVehicle.model} (${pendingConfirm.newVehicle.rego})`
                      : pendingConfirm.booking.vehicleName}
                  </span>
                </p>
                <p className="mt-1 text-stone">
                  Pickup: <span className="font-medium text-ink">{pendingConfirm.newPickupIso}</span> ({pendingConfirm.pickupTime})
                </p>
                <p className="text-stone">
                  Return: <span className="font-medium text-ink">{pendingConfirm.newReturnIso}</span> ({pendingConfirm.returnTime})
                </p>
                <p className="mt-1 text-stone">
                  Duration: <span className="price-mono font-medium text-ink">{pendingConfirm.newDays}d</span>
                </p>
                <p className="mt-1 text-stone">
                  Est. Total:{" "}
                  <span className="price-mono font-semibold text-rust">
                    {formatNZD(pendingConfirm.estimatedNewTotal)}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                disabled={isPending}
                className="rounded-xl border border-fog px-4 py-2 text-xs font-medium text-stone hover:border-stone hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDraggedUpdate}
                disabled={isPending}
                className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white hover:bg-rust-dark disabled:opacity-60"
              >
                {isPending ? "Updating..." : "Confirm Update"}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/40">
          <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-fog pb-4">
              <div>
                <p className="eyebrow">RESERVATION INSPECTOR</p>
                <div className="mt-1 flex items-center gap-2">
                  <h2 className="price-mono text-xl font-semibold text-ink">
                    {selectedBooking.reference}
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs ${
                      STATUS_BADGE[selectedBooking.status] ?? STATUS_BADGE.Confirmed
                    }`}
                  >
                    {selectedBooking.status}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-xl border border-fog px-3 py-1 text-xs font-medium text-stone hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-5 text-sm">
              <div className="grid gap-3 rounded-xl border border-fog bg-bone/50 p-3.5 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone">Customer</p>
                  <p className="mt-0.5 font-medium text-ink">{selectedBooking.customerName}</p>
                  {selectedBooking.customerPhone && (
                    <p className="text-xs text-stone">{selectedBooking.customerPhone}</p>
                  )}
                  {selectedBooking.customerEmail && (
                    <p className="text-xs text-stone">{selectedBooking.customerEmail}</p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone">Payment &amp; Total</p>
                  <p className="price-mono mt-0.5 text-base font-semibold text-ink">
                    {formatNZD(selectedBooking.totalAmount)}
                  </p>
                  <p className="text-xs text-stone">
                    Paid: {formatNZD(selectedBooking.paidAmount)} ({selectedBooking.paymentStatus})
                  </p>
                  {selectedBooking.paymentStatus === "deposit_paid" &&
                    selectedBooking.totalAmount > selectedBooking.paidAmount && (
                      <p className="text-xs font-medium text-amber-900">
                        Balance due: {formatNZD(selectedBooking.totalAmount - selectedBooking.paidAmount)}
                      </p>
                    )}
                  {selectedBooking.refundedAmount > 0 && (
                    <p className="text-xs text-rose-800">
                      Refunded: {formatNZD(selectedBooking.refundedAmount)}
                    </p>
                  )}
                  <p className="text-xs text-stone">Duration: {selectedBooking.days} day(s)</p>
                </div>
              </div>

              <form onSubmit={handleSaveInspector} className="space-y-3.5">
                <p className="eyebrow">MODIFY DATES, EXTEND OR REASSIGN</p>

                <div>
                  <span className="mb-1 block text-xs font-medium text-stone">Assigned Vehicle</span>
                  <div className="min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0"><CustomDropdown
                    value={editVehicleId}
                    onChange={setEditVehicleId}
                    options={inspectorVehicleOptions}
                    ariaLabel="Assigned Vehicle" /></div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Date</span>
                    <div className="min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none"><DatePicker
                      value={editPickupDate}
                      onChange={(v) => v && setEditPickupDate(v)}
                      mode="pickup"
                      ariaLabel="Pickup Date"
                    /></div>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Time</span>
                    <TimePicker
                      value={editPickupTime}
                      onChange={setEditPickupTime}
                      ariaLabel="Pickup Time"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Return Date</span>
                    <div className="min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none"><DatePicker
                      value={editReturnDate}
                      onChange={(v) => v && setEditReturnDate(v)}
                      mode="return"
                      rangeStartIso={editPickupDate || undefined}
                      fallbackViewIso={editPickupDate || undefined}
                      ariaLabel="Return Date"
                    /></div>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Return Time</span>
                    <TimePicker
                      value={editReturnTime}
                      onChange={setEditReturnTime}
                      ariaLabel="Return Time"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Location</span>
                    <div className="min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0"><CustomDropdown
                      value={editPickupLocId}
                      onChange={setEditPickupLocId}
                      options={inspectorLocationOptions}
                      ariaLabel="Pickup Location"
                      showLocationPin /></div>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Return Location</span>
                    <div className="min-w-0 [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0"><CustomDropdown
                      value={editReturnLocId}
                      onChange={setEditReturnLocId}
                      options={inspectorLocationOptions}
                      ariaLabel="Return Location"
                      showLocationPin /></div>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-stone">
                  <input
                    type="checkbox"
                    checked={recalcPricing}
                    onChange={(e) => setRecalcPricing(e.target.checked)}
                  />
                  <span>Recalculate rental rate, discounts, and fees automatically</span>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-stone">Internal Staff Notes</span>
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    disabled={!canWrite}
                    className="h-10 w-full rounded-xl border border-fog bg-bone px-3 text-sm leading-none disabled:opacity-60"
                  />
                </label>

                {feedback && (
                  <p
                    className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                      feedback.type === "ok"
                        ? "border-emerald-500 bg-emerald-100 text-emerald-950"
                        : "border-rose-500 bg-rose-100 text-rose-950"
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  {canWrite &&
                    selectedBooking.status !== "Returned" &&
                    selectedBooking.status !== "Closed" &&
                    selectedBooking.status !== "Cancelled" && (
                      <button
                        type="submit"
                        disabled={isPending}
                        className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white hover:bg-rust-dark disabled:opacity-60"
                      >
                        {isPending ? "Saving..." : "Save Reservation Changes"}
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => {
                      const targetUrl = `/admin/bookings/${selectedBooking.id}`;
                      setSelectedBooking(null);
                      router.push(targetUrl);
                    }}
                    className="rounded-xl border border-ink px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
                  >
                    Open Full Booking Page &rarr;
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatFilterCard({
  label,
  tooltip,
  count,
  active,
  accent = "text-ink",
  onClick,
}: {
  label: string;
  tooltip?: string;
  count: number;
  active: boolean;
  accent?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={tooltip ? `${label}: ${tooltip}` : label}
      className={`group relative rounded-2xl border p-3.5 text-left transition-colors ${
        active ? "border-rust bg-rust/5" : "border-fog bg-white hover:border-stone"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium text-stone">{label}</p>
        {tooltip && (
          <span
            aria-hidden="true"
            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-stone/40 text-[10px] font-bold text-stone group-hover:border-ink group-hover:text-ink"
          >
            i
          </span>
        )}
      </div>
      <p className={`price-mono mt-1 text-2xl font-semibold ${accent}`}>{count}</p>
      {tooltip && (
        <span
          role="tooltip"
          className="pointer-events-none invisible absolute left-1/2 top-full z-50 mt-2 w-64 -translate-x-1/2 rounded-xl border border-slate-700 bg-[#0B3048] px-3 py-2 text-[11px] font-normal leading-snug text-white opacity-0 shadow-xl transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
        >
          {tooltip}
        </span>
      )}
    </button>
  );
}
