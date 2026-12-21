"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Booking, Vehicle, VehicleCategory, Location, InsuranceTier } from "@prisma/client";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { DatePicker } from "@/components/customer/date-picker";
import { TimePicker } from "@/components/customer/time-picker";
import { CustomDropdown } from "@/components/customer/custom-dropdown";
import { updateBookingRentalDetails, updateBookingCategory } from "@/app/(customer)/booking/actions";
import { PromoCodeForm } from "@/components/booking/promo-code-form";

function computeRentalDays(pickupDate: Date, returnDate: Date): number {
  const diffMs = new Date(returnDate).getTime() - new Date(pickupDate).getTime();
  if (diffMs <= 0) return 1;
  return Math.max(1, Math.ceil(diffMs / 86_400_000));
}

type Props = {
  booking: Booking;
  vehicle?: (Vehicle & { category: VehicleCategory }) | null;
  category?: VehicleCategory | null;
  pickupLocation: Location;
  returnLocation: Location;
  insuranceTier: InsuranceTier | null;
  breakdown?: { label: string; amount: number }[];
  categories?: { id: string; name: string; defaultDailyRate: number }[];
  allowModify?: boolean;
};

function toNzIsoDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function todayNz(): string {
  return toNzIsoDate(new Date());
}

export function SummarySidebar({
  booking,
  vehicle,
  category,
  pickupLocation,
  returnLocation,
  insuranceTier,
  breakdown,
  categories = [],
  allowModify = false,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAutoEdit = searchParams?.get("autoEdit") === "1";
  const [editing, setEditing] = useState(isAutoEdit);
  const [highlightModify, setHighlightModify] = useState(isAutoEdit);

  useEffect(() => {
    if (isAutoEdit && allowModify) {
      setEditing(true);
      setHighlightModify(true);
    }
  }, [isAutoEdit, allowModify]);
  const [isPending, startTransition] = useTransition();
  const sidebarFlightRef = useRef<Promise<void> | null>(null);
  const mountedRef = useRef(true);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  function scheduleRefresh() {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      if (mountedRef.current) {
        startTransition(() => {
          router.refresh();
        });
      }
    }, 250);
  }

  function runSidebarSerialized(task: () => Promise<void>) {
    const next = (sidebarFlightRef.current ?? Promise.resolve())
      .catch(() => {})
      .then(async () => {
        if (!mountedRef.current) return;
        await task();
      });
    sidebarFlightRef.current = next;
    return next;
  }
  const [editError, setEditError] = useState<string | null>(null);

  const [editCategoryId, setEditCategoryId] = useState(
    category?.id ?? vehicle?.categoryId ?? "",
  );
  const [editPickupLoc, setEditPickupLoc] = useState(pickupLocation.name);
  const [editReturnLoc, setEditReturnLoc] = useState(returnLocation.name);
  const [editPickupDate, setEditPickupDate] = useState(() => toNzIsoDate(booking.pickupDate));
  const [editPickupTime, setEditPickupTime] = useState(
    () => booking.pickupTime || fmtNZTime(booking.pickupDate),
  );
  const [editReturnDate, setEditReturnDate] = useState(() => toNzIsoDate(booking.returnDate));
  const [editReturnTime, setEditReturnTime] = useState(
    () => booking.returnTime || fmtNZTime(booking.returnDate),
  );

  const effectiveCategory = category ?? vehicle?.category ?? null;
  const titleText = vehicle
    ? `${vehicle.make} ${vehicle.model}`
    : (effectiveCategory?.name ?? "Selected category");
  const subtitleText = vehicle
    ? `${vehicle.category.name} · ${vehicle.rego}`
    : effectiveCategory
      ? `${effectiveCategory.vehicleType} · ${effectiveCategory.seats} seats · ${effectiveCategory.transmission} · ${effectiveCategory.fuelType}`
      : "Vehicle allocated prior to pickup";

  const days = computeRentalDays(booking.pickupDate, booking.returnDate);
  const hasItemBreakdown = !!breakdown && breakdown.length > 0;

  const breakdownSum = hasItemBreakdown
    ? breakdown!.reduce((sum, row) => sum + row.amount, 0)
    : 0;
  const reconcileGap = hasItemBreakdown ? booking.totalAmount - breakdownSum : 0;
  const showReconcile = hasItemBreakdown && reconcileGap !== 0;

  function openEditor() {
    setEditError(null);
    setEditCategoryId(category?.id ?? vehicle?.categoryId ?? "");
    setEditPickupLoc(pickupLocation.name);
    setEditReturnLoc(returnLocation.name);
    setEditPickupDate(toNzIsoDate(booking.pickupDate));
    setEditPickupTime(booking.pickupTime || fmtNZTime(booking.pickupDate));
    setEditReturnDate(toNzIsoDate(booking.returnDate));
    setEditReturnTime(booking.returnTime || fmtNZTime(booking.returnDate));
    setEditing(true);
  }

  function handleSaveChanges(e: React.FormEvent) {
    e.preventDefault();
    setEditError(null);

    if (!editPickupDate || !editReturnDate) {
      setEditError("Please select both pickup and return dates.");
      return;
    }

    startTransition(async () => {
      await runSidebarSerialized(async () => {
        const currentCatId = category?.id ?? vehicle?.categoryId ?? "";
        if (editCategoryId && editCategoryId !== currentCatId) {
          const catRes = await updateBookingCategory(booking.id, editCategoryId);
          if (!mountedRef.current) return;
          if (!catRes.ok) {
            setEditError(catRes.error);
            return;
          }
        }
        const res = await updateBookingRentalDetails(booking.id, {
          pickupLocationName: editPickupLoc,
          returnLocationName: editReturnLoc,
          pickupDate: editPickupDate,
          pickupTime: editPickupTime,
          returnDate: editReturnDate,
          returnTime: editReturnTime,
        });
        if (!mountedRef.current) return;
        if (!res.ok) {
          setEditError(res.error);
          return;
        }
        setEditing(false);
        setHighlightModify(false);
        if (isAutoEdit) {
          router.replace(`/booking/${booking.id}`);
          return;
        }
        scheduleRefresh();
      });
    });
  }

  return (
    <aside
      className="h-fit space-y-4 rounded-2xl border border-fog bg-white p-6 font-sans shadow-md sticky top-20 z-20 lg:sticky lg:top-24 lg:self-start"
    >
      <div className="border-b border-fog pb-4">
        <div className="flex items-center justify-between gap-2">
          <p className="font-sans text-xs font-bold uppercase tracking-[0.12em] text-ink">
            YOUR RENTAL
          </p>
            <span className="rounded-full bg-bone px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-stone">
              {booking.reference}
            </span>
        </div>
        <p className="mt-2 font-display text-xl font-semibold text-ink">
          {titleText}{" "}
          {vehicle?.year ? (
            <span className="text-base font-normal text-stone">{vehicle.year}</span>
          ) : null}
        </p>
        <p className="mt-0.5 text-xs text-stone">{subtitleText}</p>
      </div>

      {!editing ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-fog/80 bg-bone/60 p-3.5 text-xs">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                Pickup
              </p>
              <p className="mt-1 font-semibold text-ink">{fmtNZ(booking.pickupDate)}</p>
              <p className="font-mono tabular-nums text-stone">{fmtNZTime(booking.pickupDate)}</p>
              <p className="mt-0.5 font-medium text-bush">📍 {pickupLocation.name}</p>
            </div>
            <div className="border-l border-fog pl-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                Return
              </p>
              <p className="mt-1 font-semibold text-ink">{fmtNZ(booking.returnDate)}</p>
              <p className="font-mono tabular-nums text-stone">{fmtNZTime(booking.returnDate)}</p>
              <p className="mt-0.5 font-medium text-bush">📍 {returnLocation.name}</p>
            </div>
          </div>

          {allowModify && (
            <button
              type="button"
              onClick={() => {
                setHighlightModify(false);
                openEditor();
              }}
              className={`neu-pill flex w-full items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all ${
                highlightModify
                  ? "border-[#008B8B] bg-[#0B3048] text-[#B9F12F] dark:border-[#B9F12F] dark:bg-[#B9F12F] dark:text-[#071E2E]"
                  : "border-white/80 bg-[#ECEEF3] text-[#0B3048] hover:border-[#008B8B] dark:border-white/15 dark:bg-[#0B2334] dark:text-[#F2F0EA] dark:hover:border-[#B9F12F]"
              }`}
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"
                />
              </svg>
              <span>Modify car category, dates or location</span>
            </button>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleSaveChanges}
          onFocusCapture={() => setHighlightModify(false)}
          className={`space-y-3 rounded-2xl border p-4 text-xs transition-all ${
            highlightModify
              ? "border-[#008B8B] bg-bone/80 ring-2 ring-[#008B8B]/25 dark:border-[#B9F12F] dark:ring-[#B9F12F]/25"
              : "border-fog bg-bone/70"
          }`}
        >
          <div className="flex items-center justify-between border-b border-fog/80 pb-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B3048] dark:text-[#B9F12F]">
              Modify rental details
            </p>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setHighlightModify(false);
                setEditError(null);
              }}
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-stone transition-colors hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {categories.length > 0 && (
              <div>
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-stone">
                  Car category
                </span>
                <CustomDropdown
                  ariaLabel="Car category"
                  value={editCategoryId}
                  onChange={setEditCategoryId}
                  options={categories.map((c) => ({
                    value: c.id,
                    label: `${c.name} (${formatNZD(c.defaultDailyRate)}/day)`,
                  }))}
                />
              </div>
            )}
            <div>
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-stone">
                Pickup location
              </span>
              <CustomDropdown
                ariaLabel="Pickup location"
                value={editPickupLoc}
                onChange={setEditPickupLoc}
                showLocationPin
                options={[
                  { value: "Auckland", label: "Auckland" },
                  { value: "Hamilton", label: "Hamilton" },
                ]}
              />
            </div>
            <div>
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-stone">
                Drop-off location
              </span>
              <CustomDropdown
                ariaLabel="Drop-off location"
                value={editReturnLoc}
                onChange={setEditReturnLoc}
                showLocationPin
                options={[
                  { value: "Auckland", label: "Auckland" },
                  { value: "Hamilton", label: "Hamilton" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-[1.25fr_1fr] gap-2">
            <div>
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-stone">
                Pickup date
              </span>
              <DatePicker
                value={editPickupDate}
                onChange={(v) => {
                  setEditPickupDate(v);
                  if (editReturnDate && v > editReturnDate) setEditReturnDate("");
                }}
                min={todayNz()}
                ariaLabel="Pickup date"
                mode="pickup"
              />
            </div>
            <div>
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-stone">
                Pickup time
              </span>
              <TimePicker
                value={editPickupTime}
                onChange={setEditPickupTime}
                min="00:00"
                max="23:45"
                ariaLabel="Pickup time"
                align="right"
              />
            </div>
          </div>

          <div className="grid grid-cols-[1.25fr_1fr] gap-2">
            <div>
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-stone">
                Return date
              </span>
              <DatePicker
                value={editReturnDate}
                onChange={setEditReturnDate}
                min={editPickupDate || todayNz()}
                fallbackViewIso={editPickupDate || todayNz()}
                rangeStartIso={editPickupDate || undefined}
                ariaLabel="Return date"
                mode="return"
              />
            </div>
            <div>
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-stone">
                Return time
              </span>
              <TimePicker
                value={editReturnTime}
                onChange={setEditReturnTime}
                min="00:00"
                max="23:45"
                ariaLabel="Return time"
                align="right"
              />
            </div>
          </div>

          {editError && (
            <div
              role="alert"
              className="rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-[11px] font-medium text-error"
            >
              {editError}
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-xl bg-gradient-to-r from-[#0B3048] to-[#0E5468] px-4 py-2.5 text-xs font-bold text-[#B9F12F] shadow-sm transition-all hover:brightness-110 disabled:opacity-50 dark:from-[#B9F12F] dark:to-[#4CE0B3] dark:text-[#071E2E]"
          >
            {isPending ? "Checking availability..." : "Update rental & pricing"}
          </button>
        </form>
      )}

      <div className="flex items-center justify-between text-xs">
        <span className="text-stone">Rental duration</span>
        <span className="font-mono tabular-nums rounded-full bg-bone px-2.5 py-0.5 font-semibold text-ink">
          {days} {days === 1 ? "day" : "days"}
        </span>
      </div>

      {insuranceTier && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-stone">Insurance cover</span>
          <span className="font-semibold text-ink">{insuranceTier.name}</span>
        </div>
      )}

      <div className="space-y-1.5 border-t border-fog pt-4 text-xs">
        {hasItemBreakdown ? (
          <>
            {breakdown!.map((row, idx) => {
              const displayLabel =
                row.label === "One-way fee" ? "Different Return Location fee" : row.label;
              return (
                <div key={`${row.label}-${idx}`} className="flex justify-between py-0.5">
                  <span className="text-stone">{displayLabel}</span>
                  <span
                    className={`font-mono tabular-nums font-medium ${
                      row.amount < 0 ? "text-success" : "text-ink"
                    }`}
                  >
                    {row.amount < 0 ? "-" : ""}
                    {formatNZD(Math.abs(row.amount))}
                  </span>
                </div>
              );
            })}
            {showReconcile && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Updated rental rate difference</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    reconcileGap < 0 ? "text-success" : "text-ink"
                  }`}
                >
                  {reconcileGap < 0 ? "-" : ""}
                  {formatNZD(Math.abs(reconcileGap))}
                </span>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex justify-between py-0.5">
              <span className="text-stone">
                Base rate x {days} {days === 1 ? "day" : "days"}
              </span>
              <span className="font-mono tabular-nums font-medium text-ink">
                {formatNZD(booking.baseAmount)}
              </span>
            </div>
            {booking.appliedDiscountAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">
                  {booking.appliedDiscountLabel ?? "Discount"}
                </span>
                <span className="font-mono tabular-nums font-medium text-success">
                  -{formatNZD(booking.appliedDiscountAmount)}
                </span>
              </div>
            )}
            {booking.extrasAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Extras</span>
                <span className="font-mono tabular-nums font-medium text-ink">
                  {formatNZD(booking.extrasAmount)}
                </span>
              </div>
            )}
            {booking.insuranceAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Cover</span>
                <span className="font-mono tabular-nums font-medium text-ink">
                  {formatNZD(booking.insuranceAmount)}
                </span>
              </div>
            )}
            {booking.oneWayFee > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Different Return Location fee</span>
                <span className="font-mono tabular-nums font-medium text-ink">
                  {formatNZD(booking.oneWayFee)}
                </span>
              </div>
            )}
            {booking.outOfHoursFee > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Out-of-hours fee</span>
                <span className="font-mono tabular-nums font-medium text-ink">
                  {formatNZD(booking.outOfHoursFee)}
                </span>
              </div>
            )}
          </>
        )}
      </div>
      {booking.status === "Draft" && (
        <div className="border-t border-fog pt-4">
          <PromoCodeForm bookingId={booking.id} appliedCode={booking.promoCode} />
        </div>
      )}


      <div className="border-t border-fog pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-semibold text-ink">Total (NZD)</span>
          <span className="font-mono tabular-nums text-2xl font-semibold text-rust">
            {formatNZD(booking.totalAmount)}
          </span>
        </div>
        <p className="font-mono tabular-nums mt-1 text-[11px] text-stone">
          Includes 15% GST ({formatNZD(booking.gstAmount)})
        </p>
      </div>
    </aside>
  );
}
