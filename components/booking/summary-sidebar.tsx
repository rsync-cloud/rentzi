import type { Booking, Vehicle, VehicleCategory, Location, InsuranceTier } from "@prisma/client";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { computeDays } from "@/lib/pricing";

type Props = {
  booking: Booking;
  vehicle: Vehicle & { category: VehicleCategory };
  pickupLocation: Location;
  returnLocation: Location;
  insuranceTier: InsuranceTier | null;
  breakdown?: { label: string; amount: number }[];
};

export function SummarySidebar({
  booking,
  vehicle,
  pickupLocation,
  returnLocation,
  insuranceTier,
  breakdown,
}: Props) {
  const days = computeDays(booking.pickupDate, booking.returnDate);
  const hasItemBreakdown = !!breakdown && breakdown.length > 0;

  const breakdownSum = hasItemBreakdown
    ? breakdown!.reduce((sum, row) => sum + row.amount, 0)
    : 0;
  const reconcileGap = hasItemBreakdown ? booking.totalAmount - breakdownSum : 0;
  const showReconcile = hasItemBreakdown && reconcileGap !== 0;

  return (
    <aside className="h-fit space-y-4 rounded-2xl border border-fog bg-white p-6 shadow-md lg:sticky lg:top-24">
      <div className="border-b border-fog pb-4">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">BOOKING SUMMARY</p>
          <span className="price-mono rounded-full bg-bone px-2.5 py-0.5 text-[11px] font-medium text-stone">
            {booking.reference}
          </span>
        </div>
        <p className="mt-2 font-display text-xl font-semibold text-ink">
          {vehicle.make} {vehicle.model}{" "}
          <span className="text-base font-normal text-stone">{vehicle.year}</span>
        </p>
        <p className="mt-0.5 text-xs text-stone">
          {vehicle.category.name} - {vehicle.rego}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-xl border border-fog/80 bg-bone/60 p-3.5 text-xs">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
            Pickup
          </p>
          <p className="mt-1 font-semibold text-ink">{fmtNZ(booking.pickupDate)}</p>
          <p className="price-mono text-stone">{fmtNZTime(booking.pickupDate)}</p>
          <p className="mt-0.5 font-medium text-bush">📍 {pickupLocation.name}</p>
        </div>
        <div className="border-l border-fog pl-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
            Return
          </p>
          <p className="mt-1 font-semibold text-ink">{fmtNZ(booking.returnDate)}</p>
          <p className="price-mono text-stone">{fmtNZTime(booking.returnDate)}</p>
          <p className="mt-0.5 font-medium text-bush">📍 {returnLocation.name}</p>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="text-stone">Rental duration</span>
        <span className="price-mono rounded-full bg-bone px-2.5 py-0.5 font-semibold text-ink">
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
                    className={`price-mono font-medium ${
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
                <span className="italic text-stone">Price adjustment</span>
                <span
                  className={`price-mono font-medium ${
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
              <span className="price-mono font-medium text-ink">
                {formatNZD(booking.baseAmount)}
              </span>
            </div>
            {booking.appliedDiscountAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">
                  {booking.appliedDiscountLabel ?? "Discount"}
                </span>
                <span className="price-mono font-medium text-success">
                  -{formatNZD(booking.appliedDiscountAmount)}
                </span>
              </div>
            )}
            {booking.extrasAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Extras</span>
                <span className="price-mono font-medium text-ink">
                  {formatNZD(booking.extrasAmount)}
                </span>
              </div>
            )}
            {booking.insuranceAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Cover</span>
                <span className="price-mono font-medium text-ink">
                  {formatNZD(booking.insuranceAmount)}
                </span>
              </div>
            )}
            {booking.oneWayFee > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Different Return Location fee</span>
                <span className="price-mono font-medium text-ink">
                  {formatNZD(booking.oneWayFee)}
                </span>
              </div>
            )}
            {booking.outOfHoursFee > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Out-of-hours fee</span>
                <span className="price-mono font-medium text-ink">
                  {formatNZD(booking.outOfHoursFee)}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      <div className="border-t border-fog pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-semibold text-ink">Total (NZD)</span>
          <span className="price-mono text-2xl font-semibold text-rust">
            {formatNZD(booking.totalAmount)}
          </span>
        </div>
        <p className="price-mono mt-1 text-[11px] text-stone">
          Includes 15% GST ({formatNZD(booking.gstAmount)})
        </p>
      </div>
    </aside>
  );
}
