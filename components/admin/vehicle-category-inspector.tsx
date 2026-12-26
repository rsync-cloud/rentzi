"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatNZD } from "@/lib/format";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { updateBookingCategoryAndVehicle } from "@/app/(admin)/admin/(shell)/bookings/super-admin-actions";

const LOCKED_STATUSES = new Set(["Returned", "Closed", "Cancelled"]);
const BTN = "inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-[#0B3048] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0E5468] disabled:opacity-60";

type CategoryOption = { id: string; name: string; defaultDailyRate: number };
type VehicleOption = { id: string; label: string; categoryId: string; dailyRate: number; lastDropLabel?: string; nextPickupLabel?: string };

export function VehicleCategoryInspectorButton({
  role,
  status,
  bookingId,
  updatedAtIso,
  rentalDays,
  categoryId,
  vehicleId,
  baseAmount,
  totalAmount,
  priceOverrideEnabled,
  categories,
  vehicles,
  triggerLabel,
}: {
  role: "super_admin" | "manager" | "staff" | "read_only";
  status: string;
  bookingId: string;
  updatedAtIso: string;
  rentalDays: number;
  categoryId: string;
  vehicleId: string | null;
  baseAmount: number;
  totalAmount: number;
  priceOverrideEnabled: boolean;
  categories: CategoryOption[];
  vehicles: VehicleOption[];
  triggerLabel: "Allocate Vehicle" | "Edit";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [categoryUnlocked, setCategoryUnlocked] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [selectedCatId, setSelectedCatId] = useState(categoryId);
  const [selectedVehId, setSelectedVehId] = useState(vehicleId ?? "");

  useEffect(() => {
    if (!open) {
      setSelectedCatId(categoryId);
      setSelectedVehId(vehicleId ?? "");
      setCategoryUnlocked(false);
    }
  }, [open, categoryId, vehicleId]);

  const currentCategory = categories.find((c) => c.id === categoryId);
  const selectedCategory = categories.find((c) => c.id === selectedCatId);
  const currentVehicle = vehicles.find((v) => v.id === vehicleId);
  const selectedVehicle = vehicles.find((v) => v.id === selectedVehId);
  const categoryChanged = selectedCatId !== categoryId;

  const categoryOptions: readonly DropdownOption[] = useMemo(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: `${c.name} — ${formatNZD(c.defaultDailyRate)}/day`,
      })),
    [categories],
  );

  const vehicleOptions: readonly DropdownOption[] = useMemo(
    () => [
      { value: "", label: "Select any available vehicle…" },
      ...vehicles.map((v) => ({
        value: v.id,
        label: `${v.label} — ${formatNZD(v.dailyRate)}/day`,
        meta: `Last drop off: ${v.lastDropLabel ?? "—"} · Next pick up: ${v.nextPickupLabel ?? "—"}`,
      })),
    ],
    [vehicles],
  );

  const projectedBase = useMemo(() => {
    if (priceOverrideEnabled || !categoryChanged || !selectedCategory) return baseAmount;
    return selectedCategory.defaultDailyRate * rentalDays;
  }, [priceOverrideEnabled, categoryChanged, selectedCategory, baseAmount, rentalDays]);

  if (role !== "super_admin" || LOCKED_STATUSES.has(status)) return null;

  const baseDelta = projectedBase - baseAmount;
  const projectedTotal = Math.max(0, totalAmount + baseDelta);

  function save() {
    setConfirmOpen(false);
    setError(null);
    startTransition(async () => {
      const res = await updateBookingCategoryAndVehicle({
        bookingId,
        expectedUpdatedAtIso: updatedAtIso,
        categoryId: selectedCatId,
        vehicleId: selectedVehId || null,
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
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className={BTN}
      >
        {triggerLabel}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="eyebrow text-[#0B3048]">VEHICLE &amp; CATEGORY INSPECTOR</p>
                <h3 className="font-display text-lg font-bold text-ink">Category &amp; vehicle allocation</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-stone hover:text-ink"
              >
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
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone">Booked category</p>
                  <button
                    type="button"
                    onClick={() => setCategoryUnlocked((v) => !v)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B3048] hover:bg-slate-50"
                  >
                    {categoryUnlocked ? "Lock" : "Edit"}
                  </button>
                </div>
                {categoryUnlocked ? (
                  <div className="min-w-0 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
                    <CustomDropdown
                      ariaLabel="Select booked category"
                      value={selectedCatId}
                      options={categoryOptions}
                      placeholder="Select category"
                      onChange={(val) => setSelectedCatId(val)}
                    />
                  </div>
                ) : (
                  <div className="flex h-10 items-center rounded-xl border border-fog bg-slate-100 px-3 text-sm text-slate-600">
                    {selectedCategory
                      ? `${selectedCategory.name} — ${formatNZD(selectedCategory.defaultDailyRate)}/day`
                      : selectedCatId}
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone">ALLOCATE VEHICLE</p>
                <div className="min-w-0 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
                  <CustomDropdown
                    ariaLabel="Select assigned vehicle"
                    value={selectedVehId}
                    options={vehicleOptions}
                    placeholder="Unallocated (no vehicle)"
                    onChange={(val) => setSelectedVehId(val)}
                  />
                </div>
              </div>

              <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <p className="font-semibold uppercase tracking-wide text-stone">Price impact preview</p>
                <div className="flex justify-between">
                  <span>Base rate</span>
                  <span className="price-mono">
                    {formatNZD(baseAmount)} &rarr; {formatNZD(projectedBase)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-ink">
                  <span>Estimated total</span>
                  <span className="price-mono">
                    {formatNZD(totalAmount)} &rarr; {formatNZD(projectedTotal)}
                  </span>
                </div>
                {priceOverrideEnabled && categoryChanged && (
                  <p className="text-[11px] text-amber-800">
                    Manual price override is active; base rate stays locked unless overridden in Price Inspector.
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-fog px-3 py-1.5 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={() => setConfirmOpen(true)} className={BTN}>
                Review &amp; save
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-display text-lg font-bold text-ink">Confirm Changes</h3>
            <dl className="space-y-2 text-xs">
              {selectedCatId !== categoryId && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="font-medium text-stone">Category</dt>
                  <dd className="price-mono text-right font-semibold text-ink">
                    {currentCategory?.name ?? categoryId} &rarr; {selectedCategory?.name ?? selectedCatId}
                  </dd>
                </div>
              )}
              {(selectedVehId || null) !== (vehicleId || null) && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="font-medium text-stone">Vehicle</dt>
                  <dd className="price-mono text-right font-semibold text-ink">
                    {currentVehicle?.label ?? "Unallocated"} &rarr; {selectedVehicle?.label ?? "Unallocated"}
                  </dd>
                </div>
              )}
              {projectedTotal !== totalAmount && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="font-medium text-stone">Total</dt>
                  <dd className="price-mono font-semibold text-ink">
                    {formatNZD(totalAmount)} &rarr; {formatNZD(projectedTotal)}
                  </dd>
                </div>
              )}
            </dl>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-fog px-3 py-1.5 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={save} className={BTN}>
                {pending ? "Saving…" : "Confirm & save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
