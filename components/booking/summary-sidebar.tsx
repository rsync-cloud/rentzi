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
  booking, vehicle, pickupLocation, returnLocation, insuranceTier, breakdown,
}: Props) {
  const days = computeDays(booking.pickupDate, booking.returnDate);
  const hasItemBreakdown = !!breakdown && breakdown.length > 0;

  // Reconcile the recomputed item breakdown against the saved booking total.
  // Normally these match (booking was priced with the same rules), but they
  // can diverge if a rate, discount, or promo changed after the booking was
  // created. The saved total is the source of truth - so if there's a gap,
  // we surface it as an explicit adjustment line rather than showing a
  // breakdown that doesn't add up.
  const breakdownSum = hasItemBreakdown
    ? breakdown!.reduce((sum, row) => sum + row.amount, 0)
    : 0;
  const reconcileGap = hasItemBreakdown ? booking.totalAmount - breakdownSum : 0;
  const showReconcile = hasItemBreakdown && reconcileGap !== 0;

  return (
    <aside className="sticky top-24 space-y-3 rounded-sm border border-fog bg-white p-5">
      <div>
        <p className="eyebrow">YOUR BOOKING</p>
        <p className="mt-1 font-display text-lg text-ink">
          {vehicle.make} {vehicle.model}
        </p>
        <p className="text-xs text-stone">{vehicle.category.name} - {vehicle.rego}</p>
      </div>

      <div className="border-t border-fog pt-3 text-sm">
        <p className="text-stone">Pickup</p>
        <p className="text-ink">{fmtNZ(booking.pickupDate)} at {fmtNZTime(booking.pickupDate)}</p>
        <p className="text-xs text-stone">{pickupLocation.name}</p>
      </div>

      <div className="border-t border-fog pt-3 text-sm">
        <p className="text-stone">Return</p>
        <p className="text-ink">{fmtNZ(booking.returnDate)} at {fmtNZTime(booking.returnDate)}</p>
        <p className="text-xs text-stone">{returnLocation.name}</p>
      </div>

      <div className="border-t border-fog pt-3 text-sm">
        <p className="text-stone">Duration</p>
        <p className="text-ink">
          <span className="price-mono">{days}</span> day{days === 1 ? "" : "s"}
        </p>
      </div>

      {insuranceTier && (
        <div className="border-t border-fog pt-3 text-sm">
          <p className="text-stone">Cover</p>
          <p className="text-ink">{insuranceTier.name}</p>
        </div>
      )}

      <div className="border-t border-fog pt-3 text-xs">
        {hasItemBreakdown ? (
          <>
            {breakdown!.map((row, idx) => (
              <div key={`${row.label}-${idx}`} className="flex justify-between py-0.5">
                <span className="text-stone">{row.label}</span>
                <span className={`price-mono ${row.amount < 0 ? "text-success" : "text-ink"}`}>
                  {row.amount < 0 ? "-" : ""}{formatNZD(Math.abs(row.amount))}
                </span>
              </div>
            ))}
            {showReconcile && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone italic">Price adjustment</span>
                <span className={`price-mono ${reconcileGap < 0 ? "text-success" : "text-ink"}`}>
                  {reconcileGap < 0 ? "-" : ""}{formatNZD(Math.abs(reconcileGap))}
                </span>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex justify-between py-0.5">
              <span className="text-stone">Base rate x {days} day{days === 1 ? "" : "s"}</span>
              <span className="price-mono text-ink">{formatNZD(booking.baseAmount)}</span>
            </div>
            {booking.appliedDiscountAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">
                  {booking.appliedDiscountLabel ?? "Discount"}
                </span>
                <span className="price-mono text-success">
                  -{formatNZD(booking.appliedDiscountAmount)}
                </span>
              </div>
            )}
            {booking.extrasAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Extras</span>
                <span className="price-mono text-ink">{formatNZD(booking.extrasAmount)}</span>
              </div>
            )}
            {booking.insuranceAmount > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Cover</span>
                <span className="price-mono text-ink">{formatNZD(booking.insuranceAmount)}</span>
              </div>
            )}
            {booking.oneWayFee > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">One-way fee</span>
                <span className="price-mono text-ink">{formatNZD(booking.oneWayFee)}</span>
              </div>
            )}
            {booking.outOfHoursFee > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-stone">Out-of-hours fee</span>
                <span className="price-mono text-ink">{formatNZD(booking.outOfHoursFee)}</span>
              </div>
            )}
          </>
        )}
      </div>

      <div className="border-t border-fog pt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-stone">Total</span>
          <span className="price-mono text-xl text-ink">{formatNZD(booking.totalAmount)}</span>
        </div>
        <p className="mt-1 text-[10px] text-stone">
          GST included - {formatNZD(booking.gstAmount)}
        </p>
      </div>
    </aside>
  );
}
