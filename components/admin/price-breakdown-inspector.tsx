"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatNZD } from "@/lib/format";
import { updateBookingPricingAndOptions } from "@/app/(admin)/admin/(shell)/bookings/super-admin-actions";

const LOCKED_STATUSES = new Set(["Returned", "Closed", "Cancelled"]);
const BTN = "inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-[#0B3048] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0E5468] disabled:opacity-60";

type ExtraOption = { id: string; name: string; price: number; pricingType: string };
type InsuranceOption = { id: string; name: string; dailyRate: number };

type PendingConfirm =
  | null
  | {
      rows: { label: string; before: string; after: string }[];
      baseChanged: boolean;
      newBaseAmountCents: number;
      reason: string;
      optionsChanged: boolean;
      insuranceTierId: string | null;
      hasSecondDriver: boolean;
      extraItems: { extraId: string; quantity: number }[];
      customItemName: string;
      customItemAmountCents: number;
    };

export function PriceBreakdownInspectorButton({
  role,
  status,
  bookingId,
  updatedAtIso,
  rentalDays,
  baseAmount,
  appliedDiscountAmount,
  oneWayFee,
  outOfHoursFee,
  extrasAmount,
  insuranceAmount,
  totalAmount,
  insuranceTierId,
  hasSecondDriver,
  priceOverrideReason,
  customItemName,
  customItemAmountCents,
  extras,
  insuranceTiers,
  initialExtraQuantities,
}: {
  role: "super_admin" | "manager" | "staff" | "read_only";
  status: string;
  bookingId: string;
  updatedAtIso: string;
  rentalDays: number;
  baseAmount: number;
  appliedDiscountAmount: number;
  oneWayFee: number;
  outOfHoursFee: number;
  extrasAmount: number;
  insuranceAmount: number;
  totalAmount: number;
  insuranceTierId: string | null;
  hasSecondDriver: boolean;
  priceOverrideReason: string | null;
  customItemName: string;
  customItemAmountCents: number;
  extras: ExtraOption[];
  insuranceTiers: InsuranceOption[];
  initialExtraQuantities: Record<string, number>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<PendingConfirm>(null);

  const [baseNzdStr, setBaseNzdStr] = useState((baseAmount / 100).toFixed(2));
  const [reason, setReason] = useState(priceOverrideReason ?? "");
  const [selectedTierId, setSelectedTierId] = useState<string>(insuranceTierId ?? "");
  const [secondDriver, setSecondDriver] = useState<boolean>(hasSecondDriver);
  const [extraQty, setExtraQty] = useState<Record<string, number>>(initialExtraQuantities);
  const [customName, setCustomName] = useState(customItemName);
  const [customPriceStr, setCustomPriceStr] = useState(
    customItemAmountCents > 0 ? (customItemAmountCents / 100).toFixed(2) : "",
  );

  useEffect(() => {
    if (!open) {
      setBaseNzdStr((baseAmount / 100).toFixed(2));
      setReason(priceOverrideReason ?? "");
      setSelectedTierId(insuranceTierId ?? "");
      setSecondDriver(hasSecondDriver);
      setExtraQty(initialExtraQuantities);
      setCustomName(customItemName);
      setCustomPriceStr(customItemAmountCents > 0 ? (customItemAmountCents / 100).toFixed(2) : "");
    }
  }, [
    open,
    baseAmount,
    priceOverrideReason,
    insuranceTierId,
    hasSecondDriver,
    initialExtraQuantities,
    customItemName,
    customItemAmountCents,
  ]);

  if (role !== "super_admin" || LOCKED_STATUSES.has(status)) return null;

  const parsedBaseCents = useMemo(() => {
    const cents = Math.round(parseFloat(baseNzdStr) * 100);
    return Number.isFinite(cents) && cents >= 0 ? cents : baseAmount;
  }, [baseNzdStr, baseAmount]);

  const parsedCustomCents = useMemo(() => {
    const trimmed = customName.trim();
    const raw = parseFloat(customPriceStr);
    if (!trimmed || !Number.isFinite(raw) || raw <= 0) return 0;
    return Math.round(raw * 100);
  }, [customName, customPriceStr]);

  const liveInsuranceAmount = useMemo(() => {
    const tier = insuranceTiers.find((t) => t.id === selectedTierId);
    return tier ? tier.dailyRate * rentalDays : 0;
  }, [insuranceTiers, selectedTierId, rentalDays]);

  const liveExtraItems = useMemo(
    () =>
      Object.entries(extraQty)
        .filter(([, q]) => q > 0)
        .map(([extraId, quantity]) => ({ extraId, quantity: Math.min(quantity, 20) })),
    [extraQty],
  );

  const liveExtrasAmount = useMemo(() => {
    return liveExtraItems.reduce((sum, item) => {
      const ex = extras.find((e) => e.id === item.extraId);
      if (!ex) return sum;
      const unit = ex.pricingType === "per_day" ? ex.price * rentalDays : ex.price;
      return sum + unit * item.quantity;
    }, 0);
  }, [extras, liveExtraItems, rentalDays]);

  const liveTotalAmount = Math.max(
    0,
    parsedBaseCents -
      appliedDiscountAmount +
      liveExtrasAmount +
      liveInsuranceAmount +
      parsedCustomCents +
      oneWayFee +
      outOfHoursFee,
  );

  function openReviewModal() {
    setError(null);
    const baseChanged = parsedBaseCents !== baseAmount;
    const optionsChanged =
      (selectedTierId || null) !== (insuranceTierId || null) ||
      secondDriver !== hasSecondDriver ||
      liveExtrasAmount !== extrasAmount ||
      JSON.stringify([...liveExtraItems].sort((a, b) => a.extraId.localeCompare(b.extraId))) !==
        JSON.stringify(
          Object.entries(initialExtraQuantities)
            .filter(([, q]) => q > 0)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([extraId, quantity]) => ({ extraId, quantity })),
        );

    const nextCustomName = parsedCustomCents > 0 ? customName.trim() : "";
    const customChanged =
      nextCustomName !== (customItemAmountCents > 0 ? customItemName.trim() : "") ||
      parsedCustomCents !== customItemAmountCents;

    if (baseChanged && reason.trim().length < 3) {
      setError("Enter a reason (at least 3 characters) for the price override.");
      return;
    }

    const rows: { label: string; before: string; after: string }[] = [];
    if (baseChanged) {
      rows.push({ label: "Base rate", before: formatNZD(baseAmount), after: formatNZD(parsedBaseCents) });
    }
    if (liveInsuranceAmount !== insuranceAmount || (selectedTierId || null) !== (insuranceTierId || null)) {
      const beforeTier = insuranceTiers.find((t) => t.id === insuranceTierId)?.name ?? "None";
      const afterTier = insuranceTiers.find((t) => t.id === selectedTierId)?.name ?? "None";
      rows.push({
        label: "Insurance cover",
        before: `${beforeTier} (${formatNZD(insuranceAmount)})`,
        after: `${afterTier} (${formatNZD(liveInsuranceAmount)})`,
      });
    }
    if (liveExtrasAmount !== extrasAmount) {
      rows.push({ label: "Extras total", before: formatNZD(extrasAmount), after: formatNZD(liveExtrasAmount) });
    }
    if (secondDriver !== hasSecondDriver) {
      rows.push({ label: "Second driver", before: hasSecondDriver ? "Yes" : "No", after: secondDriver ? "Yes" : "No" });
    }
    if (customChanged) {
      rows.push({
        label: nextCustomName || "Custom item",
        before: customItemAmountCents > 0 ? `${customItemName} (${formatNZD(customItemAmountCents)})` : "None",
        after: parsedCustomCents > 0 ? `${nextCustomName} (${formatNZD(parsedCustomCents)})` : "Removed",
      });
    }
    if (liveTotalAmount !== totalAmount) {
      rows.push({ label: "Total (incl. GST)", before: formatNZD(totalAmount), after: formatNZD(liveTotalAmount) });
    }

    if (rows.length === 0) {
      setError("No pricing or option changes detected.");
      return;
    }

    setConfirmModal({
      rows,
      baseChanged,
      newBaseAmountCents: parsedBaseCents,
      reason: reason.trim(),
      optionsChanged,
      insuranceTierId: selectedTierId || null,
      hasSecondDriver: secondDriver,
      extraItems: liveExtraItems,
      customItemName: nextCustomName,
      customItemAmountCents: parsedCustomCents,
    });
  }

  function confirmAndSave() {
    if (!confirmModal) return;
    const payload = confirmModal;
    setConfirmModal(null);

    startTransition(async () => {
      const res = await updateBookingPricingAndOptions({
        bookingId,
        expectedUpdatedAtIso: updatedAtIso,
        baseChanged: payload.baseChanged,
        newBaseAmountCents: payload.newBaseAmountCents,
        reason: payload.reason,
        optionsChanged: payload.optionsChanged,
        insuranceTierId: payload.insuranceTierId,
        hasSecondDriver: payload.hasSecondDriver,
        extraItems: payload.extraItems,
        customItemName: payload.customItemName,
        customItemAmountCents: payload.customItemAmountCents,
        confirmChange: true,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={() => { setError(null); setOpen(true); }} className={BTN}>
        Edit
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="eyebrow text-[#0B3048]">PRICE INSPECTOR</p>
                <h3 className="font-display text-lg font-bold text-ink">Edit pricing &amp; options</h3>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-stone hover:text-ink">
                Close
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
              {error && (
                <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-950">
                  {error}
                </p>
              )}

              <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone">Base rate (this booking)</p>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={baseNzdStr}
                  onChange={(e) => setBaseNzdStr(e.target.value)}
                  className="w-full rounded-xl border border-fog px-3 text-sm"
                />
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Override reason (required if base rate changes)"
                  className="w-full rounded-xl border border-fog px-3 text-sm"
                />
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone">Insurance cover</p>
                <select
                  value={selectedTierId}
                  onChange={(e) => setSelectedTierId(e.target.value)}
                  className="w-full rounded-xl border border-fog px-3 text-sm"
                >
                  <option value="">No insurance tier</option>
                  {insuranceTiers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {formatNZD(t.dailyRate)}/day
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone">Custom charge (name &amp; price required)</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Item name"
                    className="rounded-xl border border-fog px-3 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={customPriceStr}
                    onChange={(e) => setCustomPriceStr(e.target.value)}
                    placeholder="Price (NZD)"
                    className="rounded-xl border border-fog px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone">Add-ons &amp; extras</p>
                <div className="space-y-2">
                  {extras.map((ex) => (
                    <label key={ex.id} className="flex items-center justify-between gap-2 rounded-xl border border-fog/80 px-3 py-2 text-xs">
                      <span className="font-medium text-ink">
                        {ex.name} ({formatNZD(ex.price)}{ex.pricingType === "per_day" ? "/day" : ""})
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={extraQty[ex.id] ?? 0}
                        onChange={(e) =>
                          setExtraQty((prev) => ({
                            ...prev,
                            [ex.id]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="h-8 w-16 rounded-lg border border-fog px-2 text-right"
                      />
                    </label>
                  ))}
                </div>
                <label className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={secondDriver}
                    onChange={(e) => setSecondDriver(e.target.checked)}
                  />
                  Second driver included
                </label>
              </div>

              <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <p className="font-semibold uppercase tracking-wide text-stone">Calculated preview</p>
                <div className="flex justify-between"><span>Base rate</span><span className="price-mono">{formatNZD(parsedBaseCents)}</span></div>
                <div className="flex justify-between"><span>Insurance</span><span className="price-mono">{formatNZD(liveInsuranceAmount)}</span></div>
                <div className="flex justify-between"><span>Extras</span><span className="price-mono">{formatNZD(liveExtrasAmount)}</span></div>
                {parsedCustomCents > 0 && (
                  <div className="flex justify-between"><span>{customName.trim()}</span><span className="price-mono">{formatNZD(parsedCustomCents)}</span></div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-ink">
                  <span>Estimated total</span>
                  <span className="price-mono">{formatNZD(liveTotalAmount)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-4">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-fog px-3 py-1.5 text-xs font-semibold text-ink">
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={openReviewModal} className={BTN}>
                Review &amp; override price
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-display text-lg font-bold text-ink">Confirm Changes</h3>
            <dl className="space-y-2 text-xs">
              {confirmModal.rows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="font-medium text-stone">{row.label}</dt>
                  <dd className="price-mono font-semibold text-ink">
                    {row.before} &rarr; {row.after}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmModal(null)} className="rounded-lg border border-fog px-3 py-1.5 text-xs font-semibold text-ink">
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={confirmAndSave} className={BTN}>
                {pending ? "Saving…" : "Confirm & save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
