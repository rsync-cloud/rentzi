"use client";

import { useMemo, useState, useTransition, useEffect } from "react";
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
  Returned: "border-indigo-400 bg-indigo-100 text-indigo-950 font-semibold",
  Closed: "border-slate-500 bg-slate-300/80 text-slate-900 font-semibold",
  Cancelled: "border-rose-400 bg-rose-50 text-rose-800 line-through",
};

const BAR_STYLE: Record<string, string> = {
  Reserved: "border-amber-500 bg-amber-200/90 text-amber-950 hover:bg-amber-300/90",
  Confirmed: "border-sky-600 bg-sky-200/90 text-sky-950 hover:bg-sky-300/90",
  Hired: "border-teal-600 bg-teal-200/95 text-teal-950 hover:bg-teal-300/95",
  Overdue: "border-rose-600 bg-rose-200/95 text-rose-950 hover:bg-rose-300/95",
  Returned: "border-indigo-400 bg-indigo-100 text-indigo-950 hover:bg-indigo-200",
  Closed: "border-slate-500 bg-slate-300/80 text-slate-900 hover:bg-slate-400/70",
  Cancelled: "border-rose-400 bg-rose-100 text-rose-800 line-through",
};

const MARKER_STYLE: Record<string, { dot: string; pill: string }> = {
  Reserved: { dot: "bg-amber-500 ring-amber-300", pill: "border-amber-400 bg-amber-50 text-amber-950" },
  Confirmed: { dot: "bg-sky-600 ring-sky-300", pill: "border-sky-400 bg-sky-50 text-sky-950" },
  Hired: { dot: "bg-teal-600 ring-teal-300", pill: "border-teal-400 bg-teal-50 text-teal-950" },
  Overdue: { dot: "bg-rose-600 ring-rose-300", pill: "border-rose-400 bg-rose-50 text-rose-950" },
  Returned: { dot: "bg-indigo-600 ring-indigo-300", pill: "border-indigo-400 bg-indigo-50 text-indigo-950" },
  Closed: { dot: "bg-slate-700 ring-slate-400", pill: "border-slate-400 bg-slate-100 text-slate-900" },
};

const LEGEND_ITEMS = [
  { key: "Reserved", label: "Reserved", swatch: BAR_STYLE.Reserved, tip: "Reserved booking awaiting confirmation" },
  { key: "Confirmed", label: "Confirmed", swatch: BAR_STYLE.Confirmed, tip: "Confirmed booking ready for pickup" },
  { key: "Hired", label: "Hired", swatch: BAR_STYLE.Hired, tip: "Vehicle currently out on hire" },
  { key: "Overdue", label: "Overdue", swatch: BAR_STYLE.Overdue, tip: "Hired booking past its scheduled return time" },
  { key: "Returned", label: "Returned", swatch: BAR_STYLE.Returned, tip: "Vehicle returned; pending final balance/close" },
  { key: "Closed", label: "Closed", swatch: BAR_STYLE.Closed, tip: "Booking settled and closed (distinct from Returned)" },
] as const;

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function diffDaysIso(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const ms = Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad);
  return Math.round(ms / 86_400_000);
}

function clampSpanDays(startIso: string, endIso: string): number {
  return Math.max(1, diffDaysIso(startIso, endIso) + 1);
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

const RESERVATION_STATUS_STYLES: Record<string, string> = {
  Reserved: "border-sky-200 bg-sky-50 text-sky-900",
  Confirmed: "border-indigo-200 bg-indigo-50 text-indigo-900",
  Hired: "border-teal-300 bg-teal-50 text-teal-900",
  Overdue: "border-rose-300 bg-rose-100 text-rose-950",
  Returned: "border-amber-200 bg-amber-50 text-amber-900",
  Closed: "border-slate-300 bg-slate-200 text-slate-800",
  Cancelled: "border-zinc-200 bg-zinc-100 text-zinc-600",
};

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
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
setSelectedBooking(null);
        setSelectedVehicleId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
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

  const selectedVehicle = useMemo(
    () => (selectedVehicleId ? sortedVehicles.find((v) => v.id === selectedVehicleId) ?? null : null),
    [selectedVehicleId, sortedVehicles],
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
    setSelectedVehicleId(null);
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
    if (!selectedBooking || !canWrite) return;
    if (
      selectedBooking.status === "Returned" ||
      selectedBooking.status === "Closed" ||
      selectedBooking.status === "Cancelled"
    ) {
      setFeedback({ type: "err", text: `Cannot modify a ${selectedBooking.status} reservation.` });
      return;
    }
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
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0B3048] to-[#0E5468] px-6 py-5 text-white shadow-sm">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
            <span className="h-2 w-2 rounded-full bg-[#B9F12F]" aria-hidden="true" />
            <span>RESERVATION SHEET &amp; FLEET SCHEDULE</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
              Reservations
            </h1>
            <p className="text-xs text-white/80 sm:text-sm">
              {range.startIso} to {range.endIso} ({range.days}d) · {sortedVehicles.length} vehicles · {reservations.length} reservations
            </p>
          </div>
          <div className="flex min-w-0 flex-nowrap items-center gap-1 overflow-visible" style={{ height: "22px", maxHeight: "22px" }}>
        {[
          {
            key: "all" as const,
            label: "All Active & Planned",
            count: counts.all,
            tip: "All non-cancelled bookings in the selected date window (excludes Cancelled).",
            chip: "border-[#0E5468]/25 bg-[#F4F7FA] text-[#0B3048]",
            dot: "bg-[#0E5468]",
          },
          {
            key: "upcoming" as const,
            label: "Upcoming (Reserved / Confirmed)",
            count: counts.upcoming,
            tip: "Bookings in Reserved, Confirmed, or planned states not yet Hired or past return.",
            chip: "border-sky-300/80 bg-sky-50/90 text-sky-950",
            dot: "bg-sky-600",
          },
          {
            key: "active" as const,
            label: "Currently On Hire",
            count: counts.active,
            tip: "Vehicles currently checked out (status Hired) within their scheduled return time.",
            chip: "border-emerald-300/80 bg-emerald-50/90 text-emerald-950",
            dot: "bg-emerald-600",
          },
          {
            key: "overdue" as const,
            label: "Overdue Returns",
            count: counts.overdue,
            tip: "Active Hired bookings whose scheduled returnDate is in the past (Pacific/Auckland).",
            chip: "border-rose-300/80 bg-rose-50/90 text-rose-950",
            dot: "bg-rose-600",
          },
          {
            key: "past" as const,
            label: "Past (Returned / Closed)",
            count: counts.past,
            tip: "Completed bookings with status Returned or Closed inside the selected date window.",
            chip: "border-slate-300 bg-slate-100 text-slate-800",
            dot: "bg-slate-600",
          },
        ].map((tag) => {
          const isActive = lifecycleFilter === tag.key;
          return (
            <div key={tag.key} className="group relative shrink-0 hover:z-40">
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => setLifecycleFilter(tag.key)}
                className={`inline-flex h-4 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0 text-[10px] font-semibold leading-none transition-all ${
                  isActive
                    ? "border-[#B9F12F] bg-[#B9F12F] text-[#0B3048] font-bold shadow-sm"
                    : `${tag.chip} hover:border-[#0B3048]/40`
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-[#0B3048]" : tag.dot}`} />
                <span>{tag.label}</span>
                <span className="font-semibold tabular-nums">- {tag.count}</span>
              </button>
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute left-0 top-full z-50 mt-1.5 w-60 rounded-lg border border-slate-700 bg-[#0B3048] px-2.5 py-1.5 text-[11px] font-normal leading-snug text-white opacity-0 shadow-xl transition-opacity duration-75 group-hover:visible group-hover:opacity-100"
              >
                {tag.tip}
              </span>
            </div>
          );
        })}
      </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start pt-0.5">
          <div className="group relative inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20">
            <Link href="/admin/bookings/unallocated" className="whitespace-nowrap">
              Unallocated
            </Link>
            <span
              tabIndex={0}
              aria-label="About Unallocated bookings"
              className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-white/40 text-[10px] font-bold"
            >
              ?
            </span>
            <span
              role="tooltip"
              className="pointer-events-none invisible absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-fog bg-ink p-3 text-[11px] font-normal leading-relaxed text-bone opacity-0 shadow-lg transition-all group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
            >
              Shows bookings that have not yet been assigned to a specific vehicle, so staff can allocate an available vehicle.
            </span>
          </div>
          <Link
            href="/admin/bookings/new"
            className="inline-flex h-9 items-center whitespace-nowrap rounded-full bg-[#B9F12F] px-4 text-xs font-bold text-[#0B3048] shadow-xs transition-opacity hover:opacity-95"
          >
            + New Booking
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0B3048]/12 bg-white px-4 py-2.5 shadow-2xs xl:flex-nowrap">
        <div className="inline-flex h-8 items-center gap-1 rounded-full border border-[#0B3048]/12 bg-[#F4F7FA] p-0.5 text-xs">
          {[
            { id: "timeline" as const, label: "Fleet Timeline" },
            { id: "date_check" as const, label: "Date Inspector" },
            { id: "schedule" as const, label: `Schedule List (${filteredReservations.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`inline-flex h-7 items-center rounded-full px-3 text-[11px] font-semibold leading-none transition-colors ${
                viewMode === tab.id
                  ? "bg-[#0B3048] text-white shadow-2xs"
                  : "text-[#0B3048]/75 hover:bg-white hover:text-[#0B3048]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex flex-wrap items-center justify-end gap-2 xl:flex-nowrap">
          {viewMode === "timeline" && (
            <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
              <div className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/12 bg-[#F4F7FA] p-0.5 text-xs">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => applyPresetDays(d)}
                    className={`inline-flex h-7 items-center rounded-full px-2.5 text-[11px] font-semibold leading-none transition-colors ${
                      range.days === d ? "bg-rust text-white" : "text-stone hover:text-ink"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
              <div className="w-40 min-w-0 overflow-visible [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 [&>div>button]:!leading-none">
                <DatePicker
                  value={range.startIso}
                  onChange={(v) => v && applyDateRange(v, addDaysIso(v, range.days - 1))}
                  mode="dob"
                  quickMonthYear
                  align="left"
                  ariaLabel="Range start date"
                  placeholder="Start date"
                />
              </div>
              <span className="text-xs font-medium text-stone">to</span>
              <div className="w-40 min-w-0 overflow-visible [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 [&>div>button]:!leading-none">
                <DatePicker
                  value={rangeEndIso}
                  onChange={(v) => v && applyDateRange(range.startIso, v)}
                  min={range.startIso}
                  rangeStartIso={range.startIso}
                  fallbackViewIso={range.startIso}
                  mode="dob"
                  quickMonthYear
                  align="right"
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
                className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/15 bg-white px-3 text-[11px] font-semibold leading-none text-[#0B3048] hover:border-[#0B3048]/40"
              >
                &larr; Prev
              </button>
              <button
                type="button"
                onClick={() => applyDateRange(todayIso, addDaysIso(todayIso, range.days - 1))}
                className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/15 bg-white px-3 text-[11px] font-semibold leading-none text-[#0B3048] hover:border-[#0B3048]/40"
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
                className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/15 bg-white px-3 text-[11px] font-semibold leading-none text-[#0B3048] hover:border-[#0B3048]/40"
              >
                Next &rarr;
              </button>
            </div>
          )}
          {viewMode === "date_check" && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="text-xs font-medium text-stone">Inspect Date:</span>
              <div className="w-40 min-w-0 overflow-visible [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 [&>div>button]:!leading-none">
                <DatePicker
                  value={inspectDate}
                  onChange={(v) => v && setInspectDate(v)}
                  mode="dob"
                  quickMonthYear
                  align="right"
                  ariaLabel="Inspect date"
                  placeholder="Select date"
                />
              </div>
              <button
                type="button"
                onClick={() => setInspectDate(addDaysIso(inspectDate, -1))}
                className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/15 bg-white px-3 text-[11px] font-semibold leading-none text-[#0B3048] hover:border-[#0B3048]/40"
              >
                &larr; Prev day
              </button>
              <button
                type="button"
                onClick={() => setInspectDate(todayIso)}
                className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/15 bg-white px-3 text-[11px] font-semibold leading-none text-[#0B3048] hover:border-[#0B3048]/40"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setInspectDate(addDaysIso(inspectDate, 1))}
                className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/15 bg-white px-3 text-[11px] font-semibold leading-none text-[#0B3048] hover:border-[#0B3048]/40"
              >
                Next day &rarr;
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3.5 rounded-3xl border border-[#0B3048]/12 bg-white p-4 shadow-[0_10px_30px_-24px_rgba(11,48,72,0.35)] sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-center">
          <div className="min-w-0">
            
            <input
              id="reservations-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, reference (FD...), email, phone, or rego..."
              className="h-9 w-full rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] px-3.5 text-xs text-[#0B3048] transition-colors focus:border-[#0E5468] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="group relative flex min-w-0 items-center gap-1.5">
              <div className="min-w-0 flex-1 [&>div>button]:!h-9 [&>div>button]:!min-h-9 [&>div>button]:!rounded-xl [&>div>button]:!border-[#0B3048]/15 [&>div>button]:!bg-[#FAFBFD] [&>div>button]:!py-0">
              <CustomDropdown
                value={locationFilter}
                onChange={setLocationFilter}
                options={locationOptions}
                ariaLabel="Filter by location"
                placeholder="All locations"
                showLocationPin
              />
            </div>
              <span
                tabIndex={0}
                aria-label="About Location filter"
                className="inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-full border border-[#0B3048]/15 bg-[#FAFBFD] text-[10px] font-semibold text-[#0B3048]/70 hover:text-[#0B3048]"
              >
                ?
              </span>
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-slate-700 bg-[#0B3048] px-3 py-2 text-[11px] font-normal leading-snug text-white opacity-0 shadow-xl transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
              >
                Matches bookings where pickup, return, or both match the selected branch (not just the vehicle home depot).
              </span>
            </div>
          <div className="min-w-0">
            
            <div className="min-w-0 [&>div>button]:!h-9 [&>div>button]:!min-h-9 [&>div>button]:!rounded-xl [&>div>button]:!border-[#0B3048]/15 [&>div>button]:!bg-[#FAFBFD] [&>div>button]:!py-0">
              <CustomDropdown
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={categoryOptions}
                ariaLabel="Filter by category"
                placeholder="All categories"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setLocationFilter("");
              setCategoryFilter("");
              setLifecycleFilter("all");
              setHighlightedStatus(null);
            }}
            className={`inline-flex h-9 items-center justify-center rounded-full border px-4 text-xs font-semibold transition-colors ${
              search || locationFilter || categoryFilter || lifecycleFilter !== "all" || highlightedStatus
                ? "border-[#0E5468] bg-[#0E5468]/10 text-[#0B3048] hover:bg-[#0E5468] hover:text-white"
                : "border-[#0B3048]/12 bg-[#FAFBFD] text-[#0B3048]/60 hover:border-[#0B3048]/30 hover:text-[#0B3048]"
            }`}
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
          <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-fog bg-bone/70 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {LEGEND_ITEMS.map((item) => {
                const isSelected = highlightedStatus === item.key;
                return (
                  <div key={item.key} className="group/tip relative inline-flex">
                    <button
                      type="button"
                      aria-describedby={`marker-tip-${item.key}`}
                      onClick={() =>
                        setHighlightedStatus((prev) => (prev === item.key ? null : item.key))
                      }
                      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium leading-none transition-all ${
                        isSelected
                          ? "border-ink bg-ink text-white ring-2 ring-ink/25 shadow-2xs"
                          : `${BAR_STYLE[item.key] ?? "border-fog bg-white text-ink"} opacity-95 hover:opacity-100`
                      }`}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full bg-current opacity-80" />
                      <span>{item.label}</span>
                    </button>
                    <span
                      id={`marker-tip-${item.key}`}
                      role="tooltip"
                      className="pointer-events-none invisible absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-fog bg-ink p-2.5 text-[11px] font-normal leading-snug text-bone opacity-0 shadow-lg group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100"
                    >
                      {item.tip} — Click to {isSelected ? "clear filter" : "filter"}
                    </span>
                  </div>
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
                <div className="sticky left-0 z-10 border-r border-fog bg-bone px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-stone">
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
                      className={`border-r border-fog/60 px-1 py-1 text-center leading-tight transition-colors hover:bg-white ${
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
                        className="relative grid min-h-[48px] hover:bg-bone/20"
                        style={{
                          gridTemplateColumns: `240px repeat(${dayColumns.length}, minmax(48px, 1fr))`,
                        }}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            setSelectedBooking(null);
                            setSelectedVehicleId(v.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedBooking(null);
                              setSelectedVehicleId(v.id);
                            }
                          }}
                          className="sticky left-0 z-10 flex cursor-pointer flex-col justify-center gap-1 border-r border-fog bg-white px-2.5 py-1.5 leading-tight transition-colors hover:z-30 hover:bg-bone/50"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBooking(null);
                                setSelectedVehicleId(v.id);
                              }}
                              className="truncate text-left text-[11px] font-semibold leading-none text-ink hover:text-rust hover:underline"
                            >
                              {v.make} {v.model}
                            </button>
                            <span className="price-mono shrink-0 text-[10px] font-medium leading-none text-ink">
                              {formatNZD(v.dailyRate)}/d
                            </span>
                          </div>
                          <div className="group relative min-w-0">
                            <p className="truncate text-[10px] leading-none text-stone">
                              <span className="price-mono font-medium text-ink">{v.rego}</span> - {v.categoryName} - {v.locationName}
                            </p>
                            <span
                              role="tooltip"
                              className="pointer-events-none invisible absolute left-0 top-full z-50 mt-1 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B3048] px-2.5 py-1.5 text-[11px] font-medium leading-snug text-white opacity-0 shadow-xl transition-opacity duration-150 group-hover:visible group-hover:opacity-100"
                            >
                              {v.rego} - {v.categoryName} - {v.locationName}
                            </span>
                          </div>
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
                              className={`group absolute top-1 bottom-1 z-10 hover:z-40 flex cursor-pointer items-center justify-between overflow-visible rounded-lg border px-2 text-left text-xs shadow-2xs transition-all ${
                                BAR_STYLE[r.status] ?? BAR_STYLE.Confirmed
                              }`}
                            >
                              {!dragState && (
                                <div
                                  role="tooltip"
                                  className="pointer-events-none invisible absolute left-0 top-full z-50 mt-1.5 w-72 rounded-xl border border-slate-700 bg-[#0B3048] p-2.5 text-[11px] font-normal leading-snug text-white opacity-0 shadow-xl group-hover:visible group-hover:opacity-100"
                                >
                                  <p className="font-semibold">
                                    {r.pickupLocationPostcode ? `[${r.pickupLocationPostcode}] ` : ""}
                                    {r.reference} - {r.customerName} ({r.status})
                                  </p>
                                  <p className="mt-1 text-white/85">
                                    Pickup: {r.pickupDateLabel} {r.pickupTime} · {r.pickupLocationName}
                                    {r.pickupLocationPostcode ? ` (${r.pickupLocationPostcode})` : ""}
                                  </p>
                                  <p className="text-white/85">
                                    Return: {r.returnDateLabel} {r.returnTime} · {r.returnLocationName}
                                    {r.returnLocationPostcode ? ` (${r.returnLocationPostcode})` : ""}
                                  </p>
                                  <p className="mt-1 font-medium text-[#B9F12F]">
                                    Total: {formatNZD(r.totalAmount)}
                                  </p>
                                  {r.paidAmount > 0 && (
                                    <p className="text-white/85">Paid: {formatNZD(r.paidAmount)}</p>
                                  )}
                                  {r.paymentStatus === "deposit_paid" && r.totalAmount > r.paidAmount && (
                                    <p className="text-amber-300">
                                      Balance due: {formatNZD(r.totalAmount - r.paidAmount)}
                                    </p>
                                  )}
                                  {r.refundedAmount > 0 && (
                                    <p className="text-white/85">Refunded: {formatNZD(r.refundedAmount)}</p>
                                  )}
                                  <p className="mt-1 text-[10px] text-white/60">Click to inspect or modify</p>
                                </div>
                              )}
                              <div className="min-w-0 pr-2">
                                <p className="truncate font-semibold leading-tight">
                                  {r.pickupLocationPostcode && (
                                    <span className="mr-1 inline-flex shrink-0 items-center rounded bg-black/20 px-1 py-0.5 font-mono text-[9px] font-bold leading-none">
                                      {r.pickupLocationPostcode}
                                    </span>
                                  )}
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fog bg-white px-4 py-2.5">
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
                        <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm font-medium text-ink">
                          <span>{r.customerName}</span>
                          <span className="price-mono text-xs text-stone">({r.reference})</span>
                          <span className="text-stone">·</span>
                          <span className="text-xs font-normal text-ink">{r.vehicleName}</span>
                          <span className="price-mono text-xs font-normal text-stone">
                            ({r.vehicleRego ?? "Unallocated"})
                          </span>
                        </p>
                        <p className="text-xs text-stone">
                          {r.pickupLocationName}
                          {r.pickupLocationPostcode ? ` (${r.pickupLocationPostcode})` : ""} {r.pickupDateLabel} ({r.pickupTime}) &rarr; {r.returnLocationName}
                          {r.returnLocationPostcode ? ` (${r.returnLocationPostcode})` : ""} {r.returnDateLabel} ({r.returnTime})
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-medium text-ink">
                          <span>Total: {formatNZD(r.totalAmount)}</span>
                          <span className="text-stone">·</span>
                          <span className="text-emerald-700">Paid: {formatNZD(r.paidAmount)}</span>
                          <span className="text-stone">·</span>
                          <span className={Math.max(0, r.totalAmount - r.paidAmount) > 0 ? "text-amber-700" : "text-stone"}>
                            Pending: {formatNZD(Math.max(0, r.totalAmount - r.paidAmount))}
                          </span>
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
                          {(v as typeof v & { locationPostcode?: string }).locationPostcode
                            ? ` (${(v as typeof v & { locationPostcode?: string }).locationPostcode})`
                            : ""}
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
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {r.pickupLocationPostcode && (
                          <span className="inline-flex shrink-0 items-center rounded bg-bone px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink ring-1 ring-fog">
                            {r.pickupLocationPostcode}
                          </span>
                        )}
                        <span className="price-mono font-semibold text-rust">{r.reference}</span>
                      </div>
                    </td>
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
                        {r.pickupTime} - {r.pickupLocationName}{r.pickupLocationPostcode ? ` (${r.pickupLocationPostcode})` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-ink">{r.returnDateLabel}</p>
                      <p className="text-stone">
                        {r.returnTime} - {r.returnLocationName}{r.returnLocationPostcode ? ` (${r.returnLocationPostcode})` : ""}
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

      {selectedVehicle && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-ink/40"
          onClick={() => setSelectedVehicleId(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-fog pb-4">
              <div>
                <p className="eyebrow">VEHICLE INSPECTOR</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-semibold text-ink">
                    {selectedVehicle.make} {selectedVehicle.model}
                  </h2>
                  <span className="price-mono rounded-full border border-fog bg-bone px-2.5 py-0.5 text-xs font-medium text-ink">
                    {selectedVehicle.rego}
                  </span>
                  <span className="rounded-full border border-[#0B3048]/15 bg-[#F4F7FA] px-2.5 py-0.5 text-xs font-semibold text-[#0B3048]">
                    {selectedVehicle.status}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-stone">
                  {formatNZD(selectedVehicle.dailyRate)} / day
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVehicleId(null)}
                className="rounded-lg border border-fog px-2.5 py-1 text-xs font-medium text-stone hover:border-ink hover:text-ink"
                
              >Close</button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/vehicles/${selectedVehicle.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center rounded-full bg-[#0B3048] px-3.5 text-xs font-semibold text-[#B9F12F] hover:opacity-95"
              >
                Open full page
              </Link>
              <Link
                href={`/admin/bookings/new?vehicleId=${selectedVehicle.id}`}
                className="inline-flex h-8 items-center rounded-full border border-fog bg-white px-3.5 text-xs font-semibold text-ink hover:border-ink"
              >
                + New Booking
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-fog bg-bone/40 p-3.5 text-xs">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Year</p>
                <p className="mt-0.5 font-semibold text-ink">{selectedVehicle.year}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Registration</p>
                <p className="price-mono mt-0.5 font-semibold text-ink">{selectedVehicle.rego}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Category</p>
                <p className="mt-0.5 font-semibold text-ink">{selectedVehicle.categoryName}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Home Location</p>
                <p className="mt-0.5 font-semibold text-ink">{selectedVehicle.locationName}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Daily Rate</p>
                <p className="price-mono mt-0.5 font-semibold text-ink">{formatNZD(selectedVehicle.dailyRate)} / day</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Status</p>
                <p className="mt-0.5 font-semibold text-ink">{selectedVehicle.status}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Transmission</p>
                <p className="mt-0.5 font-semibold text-ink">{selectedVehicle.transmission}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Fuel Type</p>
                <p className="mt-0.5 font-semibold text-ink">{selectedVehicle.fuelType}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Seats / Doors</p>
                <p className="mt-0.5 font-semibold text-ink">{selectedVehicle.seats} seats · {selectedVehicle.doors} doors</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Odometer</p>
                <p className="price-mono mt-0.5 font-semibold text-ink">{selectedVehicle.odometer.toLocaleString()} km</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">WOF Expiry</p>
                <p className="price-mono mt-0.5 font-semibold text-ink">{selectedVehicle.wofExpiry ?? "—"}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Rego Expiry</p>
                <p className="price-mono mt-0.5 font-semibold text-ink">{selectedVehicle.regoExpiry ?? "—"}</p>
              </div>
              {selectedVehicle.colour && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">Colour</p>
                  <p className="mt-0.5 font-semibold text-ink">{selectedVehicle.colour}</p>
                </div>
              )}
            </div>

            <div className="mt-5 space-y-2.5">
              <p className="eyebrow">
                RESERVATIONS IN WINDOW ({filteredReservations.filter((r) => r.vehicleId === selectedVehicle.id).length})
              </p>
              {(() => {
                const vBookings = filteredReservations.filter((r) => r.vehicleId === selectedVehicle.id);
                if (vBookings.length === 0) {
                  return (
                    <p className="rounded-xl border border-dashed border-fog bg-bone/50 px-3 py-4 text-xs text-stone">
                      No reservations in the current date window for this vehicle.
                    </p>
                  );
                }
                return vBookings.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => openInspector(r)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-fog bg-bone/40 px-3 py-2.5 text-left transition-colors hover:border-ink hover:bg-bone"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        {r.customerName}
                      </p>
                      <p className="price-mono text-[11px] text-stone">
                        {r.reference} &middot; {r.pickupDateIso} &rarr; {r.returnDateIso}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-fog bg-white px-2 py-0.5 text-[10px] font-semibold text-ink">
                      {r.status}
                    </span>
                  </button>
                ));
              })()}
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

              {(() => {
                const isLocked =
                  !canWrite ||
                  selectedBooking.status === "Returned" ||
                  selectedBooking.status === "Closed" ||
                  selectedBooking.status === "Cancelled";
                const isHired =
                  selectedBooking.status === "Hired" ||
                  selectedBooking.status === "Overdue";
                const lockVehicleAndPickup = isLocked || isHired;
                return (
              <form onSubmit={handleSaveInspector} className="space-y-3.5">
                <p className="eyebrow">MODIFY DATES, EXTEND OR REASSIGN</p>
                {isLocked && (
                  <p className="rounded-lg border border-fog bg-bone/70 px-3 py-2 text-xs text-stone">
                    This {selectedBooking.status} reservation is read-only and cannot be modified.
                  </p>
                )}
                {!isLocked && isHired && (
                  <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                    Active hire: vehicle and pickup date/time are locked. You can extend the return date/time, update locations, or edit notes.
                  </p>
                )}

                <div>
                  <span className="mb-1 block text-xs font-medium text-stone">Assigned Vehicle</span>
                  <div
                    aria-disabled={lockVehicleAndPickup}
                    className={`min-w-0 [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 ${lockVehicleAndPickup ? "pointer-events-none opacity-60" : ""}`}
                  ><CustomDropdown
                    value={editVehicleId}
                    onChange={setEditVehicleId}
                    options={inspectorVehicleOptions}
                    ariaLabel="Assigned Vehicle" /></div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Date</span>
                    <div
                      aria-disabled={lockVehicleAndPickup}
                      className={`min-w-0 [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 [&>div>button]:!leading-none ${lockVehicleAndPickup ? "pointer-events-none opacity-60" : ""}`}
                    ><DatePicker
                      value={editPickupDate}
                      onChange={(v) => v && setEditPickupDate(v)}
                      mode="pickup"
                      ariaLabel="Pickup Date"
                    /></div>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Time</span>
                    <div
                      aria-disabled={lockVehicleAndPickup}
                      className={`min-w-0 [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 [&>div>button]:!leading-none ${lockVehicleAndPickup ? "pointer-events-none opacity-60" : ""}`}
                    ><TimePicker
                      value={editPickupTime}
                      onChange={setEditPickupTime}
                      ariaLabel="Pickup Time"
                    /></div>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Return Date</span>
                    <div
                      aria-disabled={isLocked}
                      className={`min-w-0 [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 [&>div>button]:!leading-none ${isLocked ? "pointer-events-none opacity-60" : ""}`}
                    ><DatePicker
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
                    <div
                      aria-disabled={isLocked}
                      className={`min-w-0 [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 [&>div>button]:!leading-none ${isLocked ? "pointer-events-none opacity-60" : ""}`}
                    ><TimePicker
                      value={editReturnTime}
                      onChange={setEditReturnTime}
                      ariaLabel="Return Time"
                    /></div>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Location</span>
                    <div
                      aria-disabled={isLocked}
                      className={`min-w-0 [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 ${isLocked ? "pointer-events-none opacity-60" : ""}`}
                    ><CustomDropdown
                      value={editPickupLocId}
                      onChange={setEditPickupLocId}
                      options={inspectorLocationOptions}
                      ariaLabel="Pickup Location"
                      showLocationPin /></div>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone">Return Location</span>
                    <div
                      aria-disabled={isLocked}
                      className={`min-w-0 [&>div>button]:!h-8 [&>div>button]:!min-h-8 [&>div>button]:!py-0 ${isLocked ? "pointer-events-none opacity-60" : ""}`}
                    ><CustomDropdown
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
                    disabled={isLocked}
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
                    disabled={isLocked}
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
                      window.open(targetUrl, "_blank", "noopener,noreferrer");
                    }}
                    className="rounded-xl border border-ink px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
                  >
                    Open Full Booking Page &rarr;
                  </button>
                </div>
              </form>
                );
              })()}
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
