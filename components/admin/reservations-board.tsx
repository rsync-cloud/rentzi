"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatNZD } from "@/lib/format";
import { updateReservationScheduleAndVehicle } from "@/app/(admin)/admin/(shell)/reservations/actions";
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
  range: { startIso: string; days: number };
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
  Reserved: "border-warning/40 bg-warning/10 text-warning",
  Confirmed: "border-info/40 bg-info/10 text-info",
  Hired: "border-success/40 bg-success/10 text-success",
  Overdue: "border-error/40 bg-error/10 text-error",
  Returned: "border-fog bg-fog/80 text-stone",
  Closed: "border-fog bg-fog/80 text-stone",
  Cancelled: "border-error/30 bg-error/5 text-error",
};

const BAR_STYLE: Record<string, string> = {
  Reserved: "border-warning/60 bg-warning/15 text-ink hover:bg-warning/25",
  Confirmed: "border-info/60 bg-info/15 text-ink hover:bg-info/25",
  Hired: "border-success/60 bg-success/20 text-ink hover:bg-success/30",
  Overdue: "border-error/70 bg-error/20 text-error hover:bg-error/30",
  Returned: "border-stone/40 bg-fog text-stone hover:bg-fog/80",
  Closed: "border-stone/40 bg-fog text-stone hover:bg-fog/80",
  Cancelled: "border-error/30 bg-error/10 text-error/70 line-through",
};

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

  const dayColumns = useMemo(() => {
    return Array.from({ length: range.days }, (_, idx) => addDaysIso(range.startIso, idx));
  }, [range.startIso, range.days]);

  const rangeEndIso = dayColumns[dayColumns.length - 1] ?? range.startIso;

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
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
  }, [vehicles, locationFilter, categoryFilter, search, reservations]);

  const filteredReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations.filter((r) => {
      if (lifecycleFilter !== "all" && r.lifecycle !== lifecycleFilter) return false;
      if (
        locationFilter &&
        r.pickupLocationName !== locationFilter &&
        r.returnLocationName !== locationFilter
      ) {
        return false;
      }
      if (categoryFilter) {
        const veh = vehicles.find((v) => v.id === r.vehicleId);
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
  }, [reservations, lifecycleFilter, locationFilter, categoryFilter, search, vehicles]);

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
    setEditVehicleId(r.vehicleId ?? vehicles[0]?.id ?? "");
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

    const oldVehicle = vehicles.find((v) => v.id === booking.vehicleId);
    const newVehicle =
      mode === "extend"
        ? oldVehicle
        : vehicles.find((v) => v.id === targetVehicleId) ?? oldVehicle;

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

  function navigateRange(newStart: string, newDays = range.days) {
    const params = new URLSearchParams();
    params.set("start", newStart);
    params.set("days", String(newDays));
    router.push(`/admin/reservations?${params.toString()}`);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <StatFilterCard
          label="All Active & Planned"
          count={counts.all}
          active={lifecycleFilter === "all"}
          onClick={() => setLifecycleFilter("all")}
        />
        <StatFilterCard
          label="Upcoming (Reserved / Confirmed)"
          count={counts.upcoming}
          active={lifecycleFilter === "upcoming"}
          accent="text-info"
          onClick={() => setLifecycleFilter("upcoming")}
        />
        <StatFilterCard
          label="Currently On Hire"
          count={counts.active}
          active={lifecycleFilter === "active"}
          accent="text-success"
          onClick={() => setLifecycleFilter("active")}
        />
        <StatFilterCard
          label="Overdue Returns"
          count={counts.overdue}
          active={lifecycleFilter === "overdue"}
          accent="text-error"
          onClick={() => setLifecycleFilter("overdue")}
        />
        <StatFilterCard
          label="Past (Returned / Closed)"
          count={counts.past}
          active={lifecycleFilter === "past"}
          accent="text-stone"
          onClick={() => setLifecycleFilter("past")}
        />
      </div>

      <div className="space-y-3 rounded-sm border border-fog bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-sm border border-fog bg-bone p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`rounded-xs px-3 py-1.5 font-medium transition-colors ${
                viewMode === "timeline" ? "bg-bush text-bone" : "text-stone hover:text-ink"
              }`}
            >
              Fleet Timeline
            </button>
            <button
              type="button"
              onClick={() => setViewMode("date_check")}
              className={`rounded-xs px-3 py-1.5 font-medium transition-colors ${
                viewMode === "date_check" ? "bg-bush text-bone" : "text-stone hover:text-ink"
              }`}
            >
              Date Inspector
            </button>
            <button
              type="button"
              onClick={() => setViewMode("schedule")}
              className={`rounded-xs px-3 py-1.5 font-medium transition-colors ${
                viewMode === "schedule" ? "bg-bush text-bone" : "text-stone hover:text-ink"
              }`}
            >
              Schedule List ({filteredReservations.length})
            </button>
          </div>

          {viewMode === "timeline" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-sm border border-fog bg-bone p-0.5 text-xs">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => navigateRange(range.startIso, d)}
                    className={`rounded-xs px-2.5 py-1 font-medium ${
                      range.days === d ? "bg-rust text-white" : "text-stone hover:text-ink"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
              <input
                type="date"
                value={range.startIso}
                onChange={(e) => e.target.value && navigateRange(e.target.value, range.days)}
                aria-label="Jump timeline start date"
                className="rounded-sm border border-fog bg-bone px-2.5 py-1 text-xs text-ink"
              />
              <button
                type="button"
                onClick={() => navigateRange(addDaysIso(range.startIso, -range.days))}
                className="rounded-sm border border-fog px-2.5 py-1 text-xs text-ink hover:border-stone"
              >
                &larr; Prev
              </button>
              <button
                type="button"
                onClick={() => navigateRange(todayIso)}
                className="rounded-sm border border-ink px-2.5 py-1 text-xs font-medium text-ink hover:bg-ink hover:text-bone"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => navigateRange(addDaysIso(range.startIso, range.days))}
                className="rounded-sm border border-fog px-2.5 py-1 text-xs text-ink hover:border-stone"
              >
                Next &rarr;
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-[1fr_auto_auto_auto]">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, reference (FD...), email, phone, or rego..."
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          >
            <option value="">All locations</option>
            {locations.map((l) => (
              <option key={l.id} value={l.name}>
                {l.name}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setLocationFilter("");
              setCategoryFilter("");
              setLifecycleFilter("all");
            }}
            className="rounded-sm border border-fog px-3 py-2 text-xs text-stone hover:border-stone hover:text-ink"
          >
            Reset
          </button>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between rounded-sm border px-3 py-2 text-xs ${
              feedback.type === "ok"
                ? "border-success/40 bg-success/10 text-success"
                : "border-error/40 bg-error/10 text-error"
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone">
            <p>
              {canWrite
                ? "Drag a bar to move dates/vehicle or drag its right edge to extend return date—a confirmation summary appears before saving."
                : "Read-only view: Click any reservation bar to inspect booking and customer details."}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-warning/60 bg-warning/20" /> Reserved
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-info/60 bg-info/20" /> Confirmed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-success/60 bg-success/25" /> Hired
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-error/70 bg-error/25" /> Overdue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-stone/40 bg-fog" /> Past
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-sm border border-fog bg-white shadow-2xs">
            <div className="min-w-[920px]">
              <div
                className="grid border-b border-fog bg-bone/80"
                style={{
                  gridTemplateColumns: `230px repeat(${dayColumns.length}, minmax(46px, 1fr))`,
                }}
              >
                <div className="sticky left-0 z-10 border-r border-fog bg-bone px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-stone">
                  Vehicle ({filteredVehicles.length})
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
                          ? "bg-rust/10 font-semibold text-rust"
                          : d.isWeekend
                          ? "bg-fog/30 text-stone"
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
                <p className="p-6 text-center text-sm text-stone">No vehicles match your filters.</p>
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
                        className="relative grid min-h-[60px] hover:bg-bone/20"
                        style={{
                          gridTemplateColumns: `230px repeat(${dayColumns.length}, minmax(46px, 1fr))`,
                        }}
                      >
                        <div className="sticky left-0 z-10 flex flex-col justify-center border-r border-fog bg-white px-3 py-2">
                          <div className="flex items-center justify-between gap-1">
                            <Link
                              href={`/admin/vehicles/${v.id}`}
                              className="price-mono text-xs font-semibold text-ink hover:text-rust"
                            >
                              {v.rego}
                            </Link>
                            <span className="price-mono text-[11px] text-stone">
                              {formatNZD(v.dailyRate)}/d
                            </span>
                          </div>
                          <p className="truncate text-xs text-ink">
                            {v.make} {v.model}
                          </p>
                          <p className="truncate text-[11px] text-stone">
                            {v.categoryName} · {v.locationName}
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
                                left: `calc(230px + (100% - 230px) * ${leftPct / 100})`,
                                width: `calc((100% - 230px) * ${widthPct / 100})`,
                              }}
                              title={`Maintenance Block: ${blk.reason} (${blk.startDateIso} to ${blk.endDateIso})`}
                              className="pointer-events-none absolute top-1 bottom-1 flex items-center overflow-hidden rounded-xs border border-dashed border-stone/50 bg-stone/15 px-2 text-[10px] font-medium text-stone"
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
                                left: `calc(230px + (100% - 230px) * ${leftPct / 100} + 2px)`,
                                width: `calc((100% - 230px) * ${widthPct / 100} - 4px)`,
                              }}
                              title={`${r.reference} · ${r.customerName} (${r.status})\nPickup: ${r.pickupDateLabel} ${r.pickupTime}\nReturn: ${r.returnDateLabel} ${r.returnTime}\nClick to inspect or modify`}
                              className={`group absolute top-1.5 bottom-1.5 z-10 flex cursor-pointer items-center justify-between overflow-hidden rounded-xs border px-2 text-left text-xs shadow-2xs transition-all ${
                                BAR_STYLE[r.status] ?? BAR_STYLE.Confirmed
                              }`}
                            >
                              <div className="min-w-0 pr-2">
                                <p className="truncate font-medium leading-tight">
                                  {r.customerName}
                                  <span className="ml-1.5 price-mono text-[10px] opacity-75">
                                    {r.reference}
                                  </span>
                                </p>
                                <p className="truncate text-[10px] opacity-80">
                                  {r.status} · {r.pickupTime}&rarr;{r.returnTime} ({r.days}d)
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
                                  className="h-full w-2 shrink-0 cursor-ew-resize border-l border-current/25 opacity-60 hover:bg-current/20 hover:opacity-100"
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-fog bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <span>Inspect Date:</span>
                <input
                  type="date"
                  value={inspectDate}
                  onChange={(e) => e.target.value && setInspectDate(e.target.value)}
                  className="rounded-sm border border-fog bg-bone px-3 py-1.5 text-sm text-ink"
                />
              </label>
              <button
                type="button"
                onClick={() => setInspectDate(addDaysIso(inspectDate, -1))}
                className="rounded-sm border border-fog px-2.5 py-1.5 text-xs text-ink hover:border-stone"
              >
                &larr; Prev day
              </button>
              <button
                type="button"
                onClick={() => setInspectDate(todayIso)}
                className="rounded-sm border border-ink px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setInspectDate(addDaysIso(inspectDate, 1))}
                className="rounded-sm border border-fog px-2.5 py-1.5 text-xs text-ink hover:border-stone"
              >
                Next day &rarr;
              </button>
            </div>
            <div className="flex gap-4 text-xs">
              <span className="text-ink">
                <strong>{dateCheckSummary.activeOnDate.length}</strong> booked / on hire
              </span>
              <span className="text-success">
                <strong>{dateCheckSummary.freeVehicles.length}</strong> available vehicles
              </span>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-sm border border-fog bg-white">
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
                          {r.vehicleRego ?? "Unallocated"} · {r.vehicleName}
                        </p>
                        <p className="text-xs text-stone">
                          {r.pickupDateLabel} ({r.pickupTime}) &rarr; {r.returnDateLabel} ({r.returnTime})
                        </p>
                      </div>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-xs font-medium ${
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

            <section className="rounded-sm border border-fog bg-white">
              <div className="flex items-center justify-between border-b border-fog px-4 py-3">
                <p className="eyebrow">AVAILABLE FLEET ON {inspectDate}</p>
                <Link href="/admin/bookings/new" className="text-xs text-rust hover:underline">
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
                          <span className="price-mono">{v.rego}</span> — {v.make} {v.model}
                        </p>
                        <p className="text-xs text-stone">
                          {v.categoryName} · {v.locationName}
                        </p>
                      </div>
                      <span className="price-mono text-xs font-medium text-ink">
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
        <div className="overflow-x-auto rounded-sm border border-fog bg-white">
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
                    <td className="px-4 py-3 price-mono font-medium text-rust">{r.reference}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{r.customerName}</p>
                      <p className="text-xs text-stone">{r.customerPhone || r.customerEmail || "-"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="price-mono text-xs font-semibold text-ink">
                        {r.vehicleRego ?? "Unallocated"}
                      </p>
                      <p className="text-xs text-stone">{r.vehicleName}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-ink">{r.pickupDateLabel}</p>
                      <p className="text-stone">
                        {r.pickupTime} · {r.pickupLocationName}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-ink">{r.returnDateLabel}</p>
                      <p className="text-stone">
                        {r.returnTime} · {r.returnLocationName}
                      </p>
                    </td>
                    <td className="px-4 py-3 price-mono text-xs">{r.days}d</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-sm border px-2 py-0.5 text-xs font-medium ${
                          STATUS_BADGE[r.status] ?? STATUS_BADGE.Confirmed
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right price-mono font-medium text-ink">
                      {formatNZD(r.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInspector(r);
                        }}
                        className="text-xs font-medium text-rust hover:underline"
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
          <div className="w-full max-w-md rounded-sm border border-fog bg-white p-5 shadow-xl">
            <p className="eyebrow">
              {pendingConfirm.mode === "extend" ? "CONFIRM RETURN EXTENSION" : "CONFIRM SCHEDULE CHANGE"}
            </p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">
              {pendingConfirm.booking.reference} — {pendingConfirm.booking.customerName}
            </h3>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-sm border border-fog bg-bone/50 p-3 text-xs">
                <p className="font-semibold uppercase tracking-wider text-stone">Previous</p>
                <p className="mt-1.5 text-ink">
                  Vehicle:{" "}
                  <span className="price-mono font-medium">
                    {pendingConfirm.oldVehicle
                      ? `${pendingConfirm.oldVehicle.rego} (${pendingConfirm.oldVehicle.make} ${pendingConfirm.oldVehicle.model})`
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

              <div className="rounded-sm border border-rust/40 bg-rust/5 p-3 text-xs">
                <p className="font-semibold uppercase tracking-wider text-rust">New</p>
                <p className="mt-1.5 text-ink">
                  Vehicle:{" "}
                  <span className="price-mono font-medium">
                    {pendingConfirm.newVehicle
                      ? `${pendingConfirm.newVehicle.rego} (${pendingConfirm.newVehicle.make} ${pendingConfirm.newVehicle.model})`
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
                className="rounded-sm border border-fog px-4 py-2 text-xs font-medium text-stone hover:border-stone hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDraggedUpdate}
                disabled={isPending}
                className="rounded-sm bg-rust px-4 py-2 text-xs font-medium text-white hover:bg-rust-dark disabled:opacity-60"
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
                    className={`rounded-sm border px-2 py-0.5 text-xs font-medium ${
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
                className="rounded-sm border border-fog px-2.5 py-1 text-xs text-stone hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-5 text-sm">
              <div className="grid gap-3 rounded-sm border border-fog bg-bone/50 p-3.5 sm:grid-cols-2">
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
                  <p className="text-xs text-stone">Duration: {selectedBooking.days} day(s)</p>
                </div>
              </div>

              <form onSubmit={handleSaveInspector} className="space-y-3">
                <p className="eyebrow">MODIFY DATES, EXTEND OR REASSIGN</p>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-stone">Assigned Vehicle</span>
                  <select
                    value={editVehicleId}
                    onChange={(e) => setEditVehicleId(e.target.value)}
                    disabled={
                      !canWrite ||
                      selectedBooking.status === "Hired" ||
                      selectedBooking.status === "Returned" ||
                      selectedBooking.status === "Closed" ||
                      selectedBooking.status === "Cancelled"
                    }
                    className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.rego} — {v.make} {v.model} ({v.categoryName}) · {formatNZD(v.dailyRate)}/d
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Date</span>
                    <input
                      type="date"
                      value={editPickupDate}
                      onChange={(e) => setEditPickupDate(e.target.value)}
                      disabled={
                        !canWrite ||
                        selectedBooking.status === "Hired" ||
                        selectedBooking.status === "Returned" ||
                        selectedBooking.status === "Closed" ||
                        selectedBooking.status === "Cancelled"
                      }
                      className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Time</span>
                    <input
                      type="time"
                      value={editPickupTime}
                      onChange={(e) => setEditPickupTime(e.target.value)}
                      disabled={
                        !canWrite ||
                        selectedBooking.status === "Hired" ||
                        selectedBooking.status === "Returned" ||
                        selectedBooking.status === "Closed" ||
                        selectedBooking.status === "Cancelled"
                      }
                      className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-stone">Return Date</span>
                    <input
                      type="date"
                      value={editReturnDate}
                      onChange={(e) => setEditReturnDate(e.target.value)}
                      disabled={
                        !canWrite ||
                        selectedBooking.status === "Returned" ||
                        selectedBooking.status === "Closed" ||
                        selectedBooking.status === "Cancelled"
                      }
                      className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-stone">Return Time</span>
                    <input
                      type="time"
                      value={editReturnTime}
                      onChange={(e) => setEditReturnTime(e.target.value)}
                      disabled={
                        !canWrite ||
                        selectedBooking.status === "Returned" ||
                        selectedBooking.status === "Closed" ||
                        selectedBooking.status === "Cancelled"
                      }
                      className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-stone">Pickup Location</span>
                    <select
                      value={editPickupLocId}
                      onChange={(e) => setEditPickupLocId(e.target.value)}
                      disabled={
                        !canWrite ||
                        selectedBooking.status === "Returned" ||
                        selectedBooking.status === "Closed" ||
                        selectedBooking.status === "Cancelled"
                      }
                      className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
                    >
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-stone">Return Location</span>
                    <select
                      value={editReturnLocId}
                      onChange={(e) => setEditReturnLocId(e.target.value)}
                      disabled={
                        !canWrite ||
                        selectedBooking.status === "Returned" ||
                        selectedBooking.status === "Closed" ||
                        selectedBooking.status === "Cancelled"
                      }
                      className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
                    >
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </label>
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
                    className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
                  />
                </label>

                {feedback && (
                  <p
                    className={`rounded-sm border px-3 py-2 text-xs ${
                      feedback.type === "ok"
                        ? "border-success/40 bg-success/10 text-success"
                        : "border-error/40 bg-error/10 text-error"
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
                        className="rounded-sm bg-rust px-4 py-2 text-xs font-medium text-white hover:bg-rust-dark disabled:opacity-60"
                      >
                        {isPending ? "Saving..." : "Save Reservation Changes"}
                      </button>
                    )}
                  <Link
                    href={`/admin/bookings/${selectedBooking.id}`}
                    className="rounded-sm border border-ink px-3.5 py-2 text-xs font-medium text-ink hover:bg-ink hover:text-bone"
                  >
                    Open Full Booking Page &rarr;
                  </Link>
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
  count,
  active,
  accent = "text-ink",
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  accent?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-sm border p-3 text-left transition-colors ${
        active ? "border-rust bg-rust/5" : "border-fog bg-white hover:border-stone"
      }`}
    >
      <p className="text-[11px] font-medium text-stone">{label}</p>
      <p className={`price-mono mt-1 text-2xl font-semibold ${accent}`}>{count}</p>
    </button>
  );
}
