"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatNZD } from "@/lib/format";
import { swapBookingVehicleWithSnapshot } from "@/app/(admin)/admin/(shell)/bookings/super-admin-actions";

const LOCKED_STATUSES = new Set(["Returned", "Closed", "Cancelled"]);

type VehicleOption = { id: string; label: string; dailyRate: number };
type ExtraOption = { id: string; name: string; price: number; pricingType: string };
type InsuranceOption = { id: string; name: string; dailyRate: number };

type PendingConfirm =
  | null
  | {
      kind: "price";
      summary: { label: string; before: string; after: string }[];
      newBaseAmountCents: number;
      reason: string;
    }
  | {
      kind: "swap";
      summary: { label: string; before: string; after: string }[];
      newVehicleId: string;
    }
  | {
      kind: "extras";
      summary: { label: string; before: string; after: string }[];
      insuranceTierId: string | null;
      hasSecondDriver: boolean;
      extraItems: { extraId: string; quantity: number }[];
    };

export function SuperAdminBookingEditor({
  role,
  bookingId,
  status,
  updatedAtIso,
  rentalDays,
  baseAmount,
  totalAmount,
  extrasAmount,
  insuranceAmount,
  insuranceTierId,
  hasSecondDriver,
  currentVehicleId,
  originalDailyRate,
  originalBaseAmount,
  priceOverrideEnabled,
  priceOverrideReason,
  vehicles,
  extras,
  insuranceTiers,
  initialExtraQuantities,
}: {
  role: "super_admin" | "manager" | "staff" | "read_only";
  bookingId: string;
  status: string;
  updatedAtIso: string;
  rentalDays: number;
  baseAmount: number;
  totalAmount: number;
  extrasAmount: number;
  insuranceAmount: number;
  insuranceTierId: string | null;
  hasSecondDriver: boolean;
  currentVehicleId: string | null;
  originalDailyRate: number | null;
  originalBaseAmount: number | null;
  priceOverrideEnabled: boolean;
  priceOverrideReason: string | null;
  vehicles: VehicleOption[];
  extras: ExtraOption[];
  insuranceTiers: InsuranceOption[];
  initialExtraQuantities: Record<string, number>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<PendingConfirm>(null);

  const [baseNzdStr, setBaseNzdStr] = useState((baseAmount / 100).toFixed(2));
  const [overrideReason, setOverrideReason] = useState(priceOverrideReason ?? "");
  const [swapVehicleId, setSwapVehicleId] = useState(currentVehicleId ?? vehicles[0]?.id ?? "");
  const [selectedTierId, setSelectedTierId] = useState<string>(insuranceTierId ?? "");
  const [secondDriver, setSecondDriver] = useState<boolean>(hasSecondDriver);
  const [extraQty, setExtraQty] = useState<Record<string, number>>(initialExtraQuantities);

  if (role !== "super_admin" || LOCKED_STATUSES.has(status)) return null;

  function openPriceConfirm() {
    setError(null);
    setNotice(null);
    const cents = Math.round(parseFloat(baseNzdStr) * 100);
    if (!Number.isFinite(cents) || cents < 0) {
      setError("Enter a valid NZD base amount.");
      return;
    }
    if (overrideReason.trim().length < 3) {
      setError("Provide an override reason (at least 3 characters).");
      return;
    }
    setConfirmModal({
      kind: "price",
      newBaseAmountCents: cents,
      reason: overrideReason.trim(),
      summary: [
        { label: "Booking base rate", before: formatNZD(baseAmount), after: formatNZD(cents) },
        {
          label: "Approx. daily rate",
          before: `${formatNZD(Math.round(baseAmount / rentalDays))}/day`,
          after: `${formatNZD(Math.round(cents / rentalDays))}/day`,
        },
        { label: "Audit reason", before: priceOverrideReason ?? "None", after: overrideReason.trim() },
      ],
    });
  }

  function openSwapConfirm() {
    setError(null);
    setNotice(null);
    const nextVeh = vehicles.find((v) => v.id === swapVehicleId);
    const curVeh = vehicles.find((v) => v.id === currentVehicleId);
    const projectedBase = priceOverrideEnabled
      ? baseAmount
      : (nextVeh?.dailyRate ?? 0) * rentalDays;

    setConfirmModal({
      kind: "swap",
      newVehicleId: swapVehicleId,
      summary: [
        { label: "Assigned vehicle", before: curVeh?.label ?? "Unallocated", after: nextVeh?.label ?? swapVehicleId },
        {
          label: "Snapshot preserved",
          before: originalBaseAmount != null ? formatNZD(originalBaseAmount) : formatNZD(baseAmount),
          after: originalBaseAmount != null ? formatNZD(originalBaseAmount) : formatNZD(baseAmount),
        },
        { label: "Booking base rate", before: formatNZD(baseAmount), after: formatNZD(projectedBase) },
      ],
    });
  }

  function openExtrasConfirm() {
    setError(null);
    setNotice(null);
    const tier = insuranceTiers.find((t) => t.id === selectedTierId);
    const projectedInsurance = tier ? tier.dailyRate * rentalDays : 0;
    const extraItems = Object.entries(extraQty)
      .filter(([, q]) => q > 0)
      .map(([extraId, quantity]) => ({ extraId, quantity }));

    const projectedExtras = extraItems.reduce((sum, item) => {
      const ex = extras.find((e) => e.id === item.extraId);
      if (!ex) return sum;
      const unit = ex.pricingType === "per_day" ? ex.price * rentalDays : ex.price;
      return sum + unit * item.quantity;
    }, 0);

    setConfirmModal({
      kind: "extras",
      insuranceTierId: selectedTierId || null,
      hasSecondDriver: secondDriver,
      extraItems,
      summary: [
        { label: "Insurance cover", before: formatNZD(insuranceAmount), after: formatNZD(projectedInsurance) },
        { label: "Extras total", before: formatNZD(extrasAmount), after: formatNZD(projectedExtras) },
        { label: "Second driver", before: hasSecondDriver ? "Yes" : "No", after: secondDriver ? "Yes" : "No" },
      ],
    });
  }

  function commitConfirmed() {
    if (!confirmModal) return;
    const currentModal = confirmModal;
    setConfirmModal(null);

    startTransition(async () => {
      if (currentModal.kind !== "swap") {
        setError("Use Price Inspector for price overrides, extras, and insurance.");
        return;
      }

      const res = await swapBookingVehicleWithSnapshot({
        bookingId,
        expectedUpdatedAtIso: updatedAtIso,
        newVehicleId: currentModal.newVehicleId,
        confirmChange: true,
      });

      if (!res.ok) {
        setError(res.error ?? "Update failed.");
        return;
      }
      setNotice("Vehicle swapped and snapshot preserved.");
      router.refresh();
    });
  }

  return (
    <section className="space-y-4 rounded-3xl border border-amber-300/90 bg-amber-50/40 p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-3">
        <div>
          <p className="eyebrow text-amber-900">SUPER ADMIN CONTROLS</p>
          <h2 className="font-display text-lg font-semibold text-ink">
            Booking-only overrides &amp; recalculations
          </h2>
        </div>
        <span className="text-xs font-medium text-amber-900">
          Current total: <strong className="price-mono">{formatNZD(totalAmount)}</strong>
        </span>
      </div>

      {originalDailyRate != null && (
        <p className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs text-stone">
          Original booked snapshot: <strong className="price-mono text-ink">{formatNZD(originalDailyRate)}/day</strong>
          {originalBaseAmount != null ? ` (${formatNZD(originalBaseAmount)} base)` : ""}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-950">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-950">
          {notice}
        </p>
      )}

      <div className="space-y-2 rounded-2xl border border-fog bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone">Manual price override (this booking only)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="number"
            step="0.01"
            min="0"
            value={baseNzdStr}
            onChange={(e) => setBaseNzdStr(e.target.value)}
            aria-label="New base amount NZD"
            className="h-10 rounded-xl border border-fog px-3 text-sm"
          />
          <input
            type="text"
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            placeholder="Reason for audit log..."
            className="h-10 rounded-xl border border-fog px-3 text-sm"
          />
        </div>
        <button
          type="button"
          disabled={pending}
          className="rounded-full bg-[#0B3048] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E5468] disabled:opacity-60"
        >
          Review &amp; override price
        </button>
      </div>

      <div className="space-y-2 rounded-2xl border border-fog bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone">Swap vehicle (preserves original snapshot)</p>
        <div className="flex flex-wrap gap-2">
          <select
            value={swapVehicleId}
            onChange={(e) => setSwapVehicleId(e.target.value)}
            className="h-10 flex-1 rounded-xl border border-fog px-3 text-sm"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} — {formatNZD(v.dailyRate)}/day
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={pending || !swapVehicleId}
            onClick={openSwapConfirm}
            className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white hover:bg-rust-dark disabled:opacity-60"
          >
            Review swap
          </button>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-fog bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone">Extras &amp; insurance cover</p>
        <select
          value={selectedTierId}
          onChange={(e) => setSelectedTierId(e.target.value)}
          className="h-10 w-full rounded-xl border border-fog px-3 text-sm"
        >
          <option value="">No insurance tier</option>
          {insuranceTiers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} — {formatNZD(t.dailyRate)}/day
            </option>
          ))}
        </select>

        <div className="grid gap-2 sm:grid-cols-2">
          {extras.map((ex) => (
            <label key={ex.id} className="flex items-center justify-between gap-2 rounded-xl border border-fog/80 px-3 py-2 text-xs">
              <span className="font-medium text-ink">{ex.name}</span>
              <input
                type="number"
                min={0}
                max={20}
                value={extraQty[ex.id] ?? 0}
                onChange={(e) =>
                  setExtraQty((prev) => ({ ...prev, [ex.id]: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="h-8 w-16 rounded-lg border border-fog px-2 text-right"
              />
            </label>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
          <input
            type="checkbox"
            checked={secondDriver}
            onChange={(e) => setSecondDriver(e.target.checked)}
          />
          Second driver included
        </label>

        <div>
          <button
            type="button"
            disabled={pending}
            className="rounded-full bg-[#0B3048] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E5468] disabled:opacity-60"
          >
            Review &amp; recalculate totals
          </button>
        </div>
      </div>

      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-display text-lg font-bold text-ink">Confirm Changes</h3>
            <dl className="space-y-2 text-xs">
              {confirmModal.summary
                .filter((row) => row.before !== row.after)
                .map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                    <dt className="font-medium text-stone">{row.label}</dt>
                    <dd className="price-mono font-semibold text-ink">
                      {row.before} &rarr; {row.after}
                    </dd>
                  </div>
                ))}
            </dl>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="rounded-full border border-fog px-4 py-2 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={commitConfirmed}
                className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white hover:bg-rust-dark disabled:opacity-60"
              >
                {pending ? "Saving…" : "Confirm & apply"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
