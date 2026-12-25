export const dynamic = "force-dynamic";
import { parseStringArray } from "@/lib/json-array";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { BookingActions } from "@/components/admin/booking-actions";
import { BookingNotesEditor } from "@/components/admin/booking-notes-editor";
import { BookingCategoryEditor } from "@/components/admin/booking-category-editor";
import { InspectionPhotoGallery } from "@/components/admin/inspection-photo-lightbox";
import { getInspectionPhotoUrl } from "../actions";
import { getCancellationPolicy } from "@/lib/settings";

export const metadata = { title: "Booking detail" };

const STATUS_MEANING: Record<string, string> = {
  Draft: "Draft checkout session - not yet a confirmed or held rental.",
  Reserved: "Pay-later hold - awaiting payment before expiry.",
  Confirmed: "Confirmed booking - ready for vehicle check-in at pickup.",
  Hired: "Active rental - vehicle is currently with the customer.",
  Overdue: "Past scheduled return time - vehicle has not been checked in yet.",
  Returned: "Vehicle checked back in - complete remaining settlement/checks before closing.",
  Closed: "Completed and finalized booking record.",
  Cancelled: "Cancelled booking - check payment/refund status if funds were collected.",
};

const STATUS_STYLES: Record<string, string> = {
  Reserved: "bg-amber-100 text-amber-950 border border-amber-300",
  Confirmed: "bg-sky-100 text-sky-950 border border-sky-300",
  Hired: "bg-emerald-100 text-emerald-950 border border-emerald-300",
  Overdue: "bg-rose-100 text-rose-950 border border-rose-300",
  Returned: "bg-stone-100 text-stone-800 border border-stone-300",
  Closed: "bg-stone-100 text-stone-800 border border-stone-300",
  Cancelled: "bg-rose-100 text-rose-950 border border-rose-300",
};

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      vehicle: { include: { category: true } },
      category: true,
      pickupLocation: true,
      returnLocation: true,
      customer: true,
      payments: { orderBy: { createdAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
      items: { include: { extra: true } },
    },
  });
  if (!booking) notFound();
  const insuranceTier = booking.insuranceTierId
    ? await prisma.insuranceTier.findUnique({ where: { id: booking.insuranceTierId }, select: { name: true } })
    : null;
  const [cancellationPolicy, categories] = await Promise.all([
    getCancellationPolicy(),
    prisma.vehicleCategory.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, defaultDailyRate: true },
    }),
  ]);

  const auditEntries = await prisma.auditLog.findMany({
    where: { entity: "Booking", entityId: id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { email: true } } },
    take: 30,
  });

  const [pickupPhotoUrls, returnPhotoUrls] = await Promise.all([
    Promise.all(parseStringArray(booking.pickupPhotoPaths).map((path) => getInspectionPhotoUrl(path))),
    Promise.all(parseStringArray(booking.returnPhotoPaths).map((path) => getInspectionPhotoUrl(path))),
  ]);

  const driver = (booking.driverJson ?? {}) as Record<string, string>;
  const driver2 = (booking.driver2Json ?? {}) as Record<string, string> | null;
  const alreadyRefunded = booking.refunds.reduce((sum, r) => sum + r.amount, 0);
  const refundableAmount = booking.paidAmount - alreadyRefunded;

  const days = Math.max(
    1,
    Math.ceil((booking.returnDate.getTime() - booking.pickupDate.getTime()) / 86_400_000),
  );
  const isOverdue = booking.status === "Hired" && booking.returnDate < new Date();

  return (
    <div className="space-y-4">
      <Link
        href="/admin/bookings"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone transition-colors hover:text-ink"
      >
        &larr; Back to all bookings
      </Link>

            <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-white/15 bg-gradient-to-r from-[#0B3048] via-[#0C3C57] to-[#0E5468] p-6 text-white shadow-[0_14px_34px_-16px_rgba(11,48,72,0.55)]">
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
            BOOKING RECORD
          </p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white md:text-3xl">
            <span className="price-mono">{booking.reference}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                STATUS_STYLES[booking.status] ?? "border border-white/25 bg-white/15 text-white"
              }`}
            >
              {booking.status}
            </span>
            {isOverdue && (
              <span className="rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-950">
                Overdue
              </span>
            )}
            <span>{STATUS_MEANING[booking.status] ?? ""}</span>
            <span className="text-white/70">&middot; created {fmtNZ(booking.createdAt)} at {fmtNZTime(booking.createdAt)}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-right backdrop-blur-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
            Total booking
          </p>
          <p className="mt-0.5 price-mono text-2xl font-extrabold text-[#B9F12F]">
            {formatNZD(booking.totalAmount)}
          </p>
        </div>
      </header>

      {booking.paymentStatus === "deposit_paid" &&
        booking.totalAmount > booking.paidAmount &&
        booking.status !== "Cancelled" && (
          <div className="rounded-2xl border-l-4 border-l-amber-500 border border-amber-200 bg-amber-50/90 p-5 shadow-[0_10px_24px_-16px_rgba(180,83,9,0.35)]">
            <p className="eyebrow text-amber-900">DEPOSIT PAID - BALANCE DUE</p>
            <div className="mt-2.5 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-amber-900/80">Deposit paid</p>
                <p className="price-mono font-semibold text-ink">{formatNZD(booking.paidAmount)}</p>
              </div>
              <div>
                <p className="text-xs text-amber-900/80">Total</p>
                <p className="price-mono font-semibold text-ink">{formatNZD(booking.totalAmount)}</p>
              </div>
              <div>
                <p className="text-xs text-amber-900/80">Balance to collect</p>
                <p className="price-mono font-semibold text-amber-950">
                  {formatNZD(booking.totalAmount - booking.paidAmount)}
                </p>
              </div>
            </div>
          </div>
        )}

      {booking.status === "Cancelled" && refundableAmount > 0 && (
        <div className="rounded-2xl border-l-4 border-l-rose-600 border border-rose-200 bg-rose-50/90 p-5 shadow-[0_10px_24px_-16px_rgba(190,24,93,0.35)]">
          <p className="eyebrow text-rose-900">REFUND PENDING - REVIEW AND PROCESS</p>
          <div className="mt-2.5 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-rose-900/80">Customer paid</p>
              <p className="price-mono font-semibold text-ink">{formatNZD(booking.paidAmount)}</p>
            </div>
            <div>
              <p className="text-xs text-rose-900/80">Already refunded</p>
              <p className="price-mono font-semibold text-ink">
                {formatNZD(booking.paidAmount - refundableAmount)}
              </p>
            </div>
            <div>
              <p className="text-xs text-rose-900/80">Pending refund</p>
              <p className="price-mono font-semibold text-rose-950">
                {formatNZD(refundableAmount)}
              </p>
            </div>
          </div>
          {(() => {
            const cancelledAt = booking.cancelledAt ?? new Date();
            const rawHours = (booking.pickupDate.getTime() - cancelledAt.getTime()) / 3_600_000;
            const hoursBefore = Math.max(0, rawHours);
            const sortedTiers = [...cancellationPolicy.tiers].sort(
              (a, b) => b.minHoursBefore - a.minHoursBefore,
            );
            const matchedTier = sortedTiers.find((t) => hoursBefore >= t.minHoursBefore);
            const lowestTier = sortedTiers[sortedTiers.length - 1];
            const effectiveTier =
              matchedTier ??
              (lowestTier
                ? {
                    minHoursBefore: 0,
                    refundPercent: 0,
                    label: `Under ${lowestTier.minHoursBefore}h before pickup`,
                  }
                : {
                    minHoursBefore: 0,
                    refundPercent: 0,
                    label: "Standard notice window",
                  });
            const policyRefund = Math.round(
              (booking.paidAmount * effectiveTier.refundPercent) / 100,
            );
            const policySummary = sortedTiers
              .map((t) => `${t.label}: ${t.refundPercent}%`)
              .join(" · ");

            return (
              <div className="mt-3 space-y-2 rounded-xl border border-rose-200/80 bg-white/75 p-3 text-xs text-rose-950">
                <p className="font-medium">
                  Customer cancelled per policy. Use &ldquo;Issue refund&rdquo; in the action panel to process via Stripe.
                </p>
                <div className="grid gap-2 border-t border-rose-200/70 pt-2 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-rose-900/75">Cancelled at</p>
                    <p className="font-semibold">
                      {booking.cancelledAt
                        ? `${fmtNZ(booking.cancelledAt)} at ${fmtNZTime(booking.cancelledAt)}`
                        : "Recorded on booking"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-rose-900/75">Notice before pickup</p>
                    <p className="font-semibold">
                      {rawHours >= 0
                        ? `${hoursBefore.toFixed(1)} hours (${(hoursBefore / 24).toFixed(1)} days)`
                        : "After scheduled pickup"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-rose-900/75">Matched policy tier</p>
                    <p className="font-semibold">
                      {effectiveTier.label} ({effectiveTier.refundPercent}% &rarr; {formatNZD(policyRefund)})
                    </p>
                  </div>
                </div>
                {policySummary && (
                  <p className="border-t border-rose-200/70 pt-1.5 text-[11px] text-rose-900/80">
                    Current policy tiers: {policySummary}
                  </p>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {booking.status === "Reserved" && booking.paymentStatus === "unpaid" && (
        <div className="rounded-2xl border-l-4 border-l-amber-500 border border-amber-200 bg-amber-50/90 p-5 shadow-[0_10px_24px_-16px_rgba(180,83,9,0.35)]">
          <p className="eyebrow text-amber-900">PENDING PAYMENT - AWAITING CUSTOMER</p>
          <div className="mt-2.5 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-amber-900/80">Amount due</p>
              <p className="price-mono font-semibold text-ink">{formatNZD(booking.totalAmount)}</p>
            </div>
            <div>
              <p className="text-xs text-amber-900/80">Reservation expires</p>
              <p className="price-mono font-semibold text-ink">
                {booking.paymentDueAt ? fmtNZ(booking.paymentDueAt) : "-"}
              </p>
            </div>
            <div>
              <p className="text-xs text-amber-900/80">Created</p>
              <p className="price-mono font-semibold text-ink">{fmtNZ(booking.createdAt)} {fmtNZTime(booking.createdAt)}</p>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-amber-950/85">
            Customer was emailed a payment link. Unpaid reservations auto-cancel after expiry.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Section title="CUSTOMER">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Row
                label="Name"
                value={
                  booking.guestName ||
                  `${booking.customer?.firstName ?? ""} ${booking.customer?.lastName ?? ""}`.trim() ||
                  "-"
                }
              />
              <Row label="Email" value={booking.guestEmail ?? "-"} />
              <Row label="Phone" value={booking.guestPhone ?? "-"} />
              {booking.customerId && (
                <Row
                  label="Account"
                  value={
                    <Link
                      href={`/admin/customers/${booking.customerId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0B3048] hover:underline"
                    >
                      View customer &rarr;
                    </Link>
                  }
                />
              )}
            </dl>
          </Section>

          <Section title="DRIVERS">
            {driver?.firstName || driver?.fullName ? (
              <details open className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_20px_-14px_rgba(11,48,72,0.22)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
                  <span className="eyebrow text-[#0B3048]">PRIMARY DRIVER</span>
                  <svg className="h-4 w-4 text-[#0B3048] transition-transform duration-200 group-open:rotate-180" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                  </svg>
                </summary>
                <div className="mt-3">
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <Row
                    label="Name"
                    value={`${driver.firstName ?? ""} ${driver.lastName ?? ""}`.trim() || driver.fullName || "-"}
                  />
                  <Row label="Email" value={driver.email ?? "-"} />
                  <Row label="Phone" value={driver.phone ?? "-"} />
                  <Row label="DOB" value={driver.dob ?? "-"} />
                  <Row label="Licence" value={driver.licenceNumber ?? driver.licenseNumber ?? "-"} />
                  <Row label="Expiry" value={driver.licenceExpiry ?? driver.licenseExpiry ?? "-"} />
                  <Row label="Issuing country" value={driver.licenceCountry ?? "-"} />
                  <Row label="Licence class" value={driver.licenceClass ?? "-"} />
                  <Row
                    label="Address"
                    value={`${driver.address1 ?? ""} ${driver.address2 ?? ""}`.trim() || "-"}
                  />
                  <Row label="City" value={[driver.city, driver.postcode].filter(Boolean).join(" ") || "-"} />
                </dl>
                </div>
              </details>
            ) : (
              <p className="text-sm text-stone">No primary driver details captured.</p>
            )}

            {(() => {
              const rawExtra = Array.isArray((driver2 as any)?._extraDrivers) && (driver2 as any)._extraDrivers.length > 0
                ? ((driver2 as any)._extraDrivers as any[])
                : driver2 && (driver2.firstName || (driver2 as any).fullName)
                  ? [driver2]
                  : [];
              if (rawExtra.length === 0) return null;
              return (
                <div className="mt-4 space-y-3">
                  {rawExtra.map((ex, idx) => (
                    <details
                      key={idx}
                      open
                      className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_20px_-14px_rgba(11,48,72,0.22)]"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
                        <span className="eyebrow text-[#0B3048]">ADDITIONAL DRIVER {idx + 1}</span>
                        <svg className="h-4 w-4 text-[#0B3048] transition-transform duration-200 group-open:rotate-180" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                        </svg>
                      </summary>
                      <div className="mt-3">
                      <dl className="grid gap-2.5 text-sm sm:grid-cols-2">
                        <Row
                          label="Name"
                          value={`${ex.firstName ?? ""} ${ex.lastName ?? ""}`.trim() || ex.fullName || "-"}
                        />
                        <Row label="Email" value={ex.email ?? "-"} />
                        <Row label="Phone" value={ex.phone ?? "-"} />
                        <Row label="Licence" value={ex.licenceNumber ?? ex.licenseNumber ?? "-"} />
                        <Row label="Expiry" value={ex.licenceExpiry ?? ex.licenseExpiry ?? "-"} />
                        <Row label="Country" value={ex.licenceCountry ?? "-"} />
                        <Row label="City" value={ex.city ?? "-"} />
                      </dl>
                      </div>
                    </details>
                  ))}
                </div>
              );
            })()}
          </Section>

          <Section title="VEHICLE">
            {booking.vehicle ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Row
                  label="Vehicle"
                  value={`${booking.vehicle.make} ${booking.vehicle.model} (${booking.vehicle.year})`}
                />
                <Row label="Rego" value={<span className="price-mono font-semibold">{booking.vehicle.rego}</span>} />
                <Row label="Category" value={booking.vehicle.category.name} />
                <Row
                  label="Link"
                  value={
                    <Link
                      href={`/admin/vehicles/${booking.vehicle.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0B3048] hover:underline"
                    >
                      View vehicle &rarr;
                    </Link>
                  }
                />
              </dl>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
                <span>Unallocated - no specific fleet vehicle assigned yet.</span>
                <a
                  href="/admin/bookings?filter=unallocated"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-[#0B3048] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0E5468]"
                >
                  Allocate Vehicle
                </a>
              </div>
            )}
            {booking.vehicle && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled
                  className="cursor-not-allowed rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-400"
                >
                  Allocate Vehicle
                </button>
              </div>
            )}
          </Section>

          <Section title="DATES & LOCATIONS">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Row
                label="Pickup"
                value={`${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)}`}
              />
              <Row label="Pickup location" value={booking.pickupLocation.name} />
              <Row
                label="Return"
                value={`${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)}`}
              />
              <Row label="Return location" value={booking.returnLocation.name} />
              <Row label="Duration" value={`${days} day${days === 1 ? "" : "s"}`} />
              <Row label="Source" value={booking.source} />
            </dl>
          </Section>

          <Section title="PRICE BREAKDOWN & PAYMENT STATUS">
            <div className="space-y-2 text-sm">
              <Line
                label={`Base rate (${formatNZD(Math.round(booking.baseAmount / Math.max(1, days)))}/day × ${days} day${days === 1 ? "" : "s"})`}
                amount={booking.baseAmount}
              />
              {booking.appliedDiscountAmount > 0 && booking.appliedDiscountLabel && (
                <Line
                  label={booking.appliedDiscountLabel}
                  amount={-booking.appliedDiscountAmount}
                  positive
                />
              )}
              {booking.extrasAmount > 0 && (
                <div>
                  <Line label="Extras" amount={booking.extrasAmount} />
                  {booking.items.length > 0 && (
                    <details className="mt-1.5 rounded-xl border border-slate-200/80 bg-[#f8fafc] px-3 py-2 text-xs">
                      <summary className="cursor-pointer font-semibold text-stone hover:text-ink">
                        Extras breakdown ({booking.items.length} item{booking.items.length === 1 ? "" : "s"})
                      </summary>
                      <ul className="mt-2 space-y-1.5 border-t border-slate-200/70 pt-2">
                        {booking.items.map((i) => (
                          <li key={i.id} className="flex items-center justify-between gap-2">
                            <span className="font-medium text-ink">
                              {i.extra.name} &times; {i.quantity}
                            </span>
                            <span className="price-mono font-medium text-ink">
                              {formatNZD(i.totalPrice)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
              {booking.insuranceAmount > 0 && (
                <Line
    label={insuranceTier?.name ? `Insurance (${insuranceTier.name})` : "Insurance"}
    amount={booking.insuranceAmount}
  />
              )}
              {booking.oneWayFee > 0 && <Line label="One-way fee" amount={booking.oneWayFee} />}
              {booking.outOfHoursFee > 0 && (
                <Line label="Out-of-hours fee" amount={booking.outOfHoursFee} />
              )}
              <div className="mt-2 flex justify-between border-t border-slate-200 pt-2.5">
                <span className="font-semibold text-ink">Total (incl. GST)</span>
                <span className="price-mono text-base font-semibold text-ink">
                  {formatNZD(booking.totalAmount)}
                </span>
              </div>
              <p className="text-xs text-stone">GST included - {formatNZD(booking.gstAmount)}</p>

              {(() => {
                const balanceDue = Math.max(0, booking.totalAmount - booking.paidAmount);
                const overpaidAmount = Math.max(0, booking.paidAmount - booking.totalAmount);
                const isCancelled = booking.status === "Cancelled";
                const isFullyPaid =
                  !isCancelled && booking.paidAmount >= booking.totalAmount && booking.totalAmount > 0;
                const isDepositPaid =
                  !isCancelled && booking.paidAmount > 0 && balanceDue > 0;
                const isUnpaid = !isCancelled && booking.paidAmount === 0;

                const boxStyle = isFullyPaid
                  ? "border-emerald-300 bg-emerald-50/90 text-emerald-950"
                  : isDepositPaid
                    ? "border-amber-300 bg-amber-50/90 text-amber-950"
                    : isCancelled
                      ? "border-rose-300 bg-rose-50/90 text-rose-950"
                      : "border-amber-300 bg-amber-50/90 text-amber-950";

                const badgeStyle = isFullyPaid
                  ? "bg-emerald-600 text-white"
                  : isDepositPaid
                    ? "bg-amber-600 text-white"
                    : isCancelled
                      ? "bg-rose-600 text-white"
                      : "bg-amber-600 text-white";

                const statusLabel = isFullyPaid
                  ? "PAID IN FULL"
                  : isDepositPaid
                    ? "DEPOSIT PAID - BALANCE DUE"
                    : isCancelled
                      ? refundableAmount > 0
                        ? "CANCELLED - REFUND PENDING"
                        : alreadyRefunded > 0
                          ? "CANCELLED - REFUNDED"
                          : "CANCELLED - UNPAID"
                      : "UNPAID - PAYMENT PENDING";

                return (
                  <div className={`mt-4 rounded-2xl border p-4 ${boxStyle}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeStyle}`}
                      >
                        {statusLabel}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                        {booking.paymentStatus.replace(/_/g, " ")}
                      </span>
                    </div>

                    <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                      <div className="rounded-xl bg-white/80 px-3 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-stone">
                          Paid to date
                        </p>
                        <p className="mt-0.5 price-mono text-sm font-bold text-ink">
                          {formatNZD(booking.paidAmount)}
                        </p>
                      </div>

                      {alreadyRefunded > 0 ? (
                        <div className="rounded-xl bg-white/80 px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-stone">
                            Refunded
                          </p>
                          <p className="mt-0.5 price-mono text-sm font-bold text-emerald-800">
                            {formatNZD(alreadyRefunded)}
                          </p>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-white/80 px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-stone">
                            Booking total
                          </p>
                          <p className="mt-0.5 price-mono text-sm font-bold text-ink">
                            {formatNZD(booking.totalAmount)}
                          </p>
                        </div>
                      )}

                      <div className="rounded-xl bg-white/80 px-3 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-stone">
                          {isCancelled ? "Refundable balance" : "Remaining balance"}
                        </p>
                        <p
                          className={`mt-0.5 price-mono text-sm font-bold ${
                            isCancelled
                              ? refundableAmount > 0
                                ? "text-rose-800"
                                : "text-ink"
                              : balanceDue > 0
                                ? "text-amber-900"
                                : "text-emerald-800"
                          }`}
                        >
                          {isCancelled
                            ? formatNZD(Math.max(0, refundableAmount))
                            : formatNZD(balanceDue)}
                        </p>
                      </div>
                    </div>

                    {isUnpaid && (
                      <p className="mt-2.5 text-xs font-medium">
                        No payment has been captured yet. Full amount ({formatNZD(booking.totalAmount)}) is outstanding.
                      </p>
                    )}
                    {isDepositPaid && (
                      <p className="mt-2.5 text-xs font-medium">
                        Deposit received. Collect remaining {formatNZD(balanceDue)} at pickup or via &ldquo;Collect balance&rdquo;.
                      </p>
                    )}
                    {isFullyPaid && (
                      <p className="mt-2.5 text-xs font-medium">
                        Full payment settled ({formatNZD(booking.paidAmount)}). No customer balance due.
                      </p>
                    )}
                    {!isCancelled && overpaidAmount > 0 && (
                      <p className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs font-semibold text-amber-950">
                        OVERPAYMENT - REFUND REVIEW: Paid amount ({formatNZD(booking.paidAmount)}) exceeds updated total ({formatNZD(booking.totalAmount)}) by {formatNZD(overpaidAmount)}. Review and process a partial refund if required.
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          </Section>

          <Section title="PAYMENTS">
            {booking.payments.length === 0 ? (
              <p className="text-sm text-stone">No payments recorded.</p>
            ) : (
              <ul className="divide-y divide-fog/70 text-sm">
                {booking.payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3 py-2">
                    <div>
                      <p className="font-medium text-ink">
                        {p.method ?? "card"} &middot; {p.status}
                      </p>
                      <p className="text-xs text-stone">
                        {fmtNZ(p.createdAt)} &middot;{" "}
                        <span className="price-mono">{p.stripeIntentId}</span>
                      </p>
                    </div>
                    <span className="price-mono font-semibold text-ink">
                      {formatNZD(p.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {booking.refunds.length > 0 && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-[#f8fafc] p-3.5">
                <p className="eyebrow mb-2 text-stone">REFUNDS</p>
                <ul className="space-y-1.5 text-sm">
                  {booking.refunds.map((r) => (
                    <li key={r.id} className="flex justify-between gap-2">
                      <div>
                        <p className="font-semibold text-emerald-800">-{formatNZD(r.amount)}</p>
                        <p className="text-xs text-stone">
                          {r.reason ?? "-"} &middot; {fmtNZ(r.createdAt)}
                        </p>
                      </div>
                      {r.stripeRefundId && (
                        <span className="price-mono text-[10px] text-stone">
                          {r.stripeRefundId}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          {(booking.pickupInspectedAt || booking.returnInspectedAt) && (
            <Section title="INSPECTION">
              <div className="grid gap-4 sm:grid-cols-2">
                {booking.pickupInspectedAt && (
                  <div className="rounded-2xl border border-slate-200 bg-[#f8fafc]/40 p-3.5">
                    <p className="eyebrow mb-2 text-bush">CHECK-IN</p>
                    <dl className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-stone">Odometer</dt>
                        <dd className="price-mono font-medium text-ink">
                          {booking.pickupOdometer?.toLocaleString() ?? "-"} km
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-stone">Fuel</dt>
                        <dd className="text-ink">{booking.pickupFuelLevel ?? "-"}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-stone">At</dt>
                        <dd className="text-ink">{fmtNZ(booking.pickupInspectedAt)}</dd>
                      </div>
                    </dl>
                    {booking.pickupNotes && (
                      <p className="mt-2 whitespace-pre-wrap text-xs text-stone">
                        {booking.pickupNotes}
                      </p>
                    )}
                    <InspectionPhotoGallery
                      groupLabel="CHECK-IN INSPECTION PHOTOS"
                      photos={pickupPhotoUrls
                        .filter((u): u is string => !!u)
                        .map((url, i) => ({
                          url,
                          alt: `Check-in inspection photo ${i + 1}`,
                        }))}
                    />
                  </div>
                )}
                {booking.returnInspectedAt && (
                  <div className="rounded-2xl border border-slate-200 bg-[#f8fafc]/40 p-3.5">
                    <p className="eyebrow mb-2 text-[#0B3048]">CHECK-OUT</p>
                    <dl className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-stone">Odometer</dt>
                        <dd className="price-mono font-medium text-ink">
                          {booking.returnOdometer?.toLocaleString() ?? "-"} km
                        </dd>
                      </div>
                      {booking.pickupOdometer != null && booking.returnOdometer != null && (
                        <div className="flex justify-between">
                          <dt className="text-stone">Distance</dt>
                          <dd className="price-mono font-medium text-ink">
                            {(booking.returnOdometer - booking.pickupOdometer).toLocaleString()} km
                          </dd>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <dt className="text-stone">Fuel</dt>
                        <dd className="text-ink">{booking.returnFuelLevel ?? "-"}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-stone">At</dt>
                        <dd className="text-ink">{fmtNZ(booking.returnInspectedAt)}</dd>
                      </div>
                    </dl>
                    {booking.returnNotes && (
                      <p className="mt-2 whitespace-pre-wrap text-xs text-stone">
                        {booking.returnNotes}
                      </p>
                    )}
                    <InspectionPhotoGallery
                      groupLabel="CHECK-OUT INSPECTION PHOTOS"
                      photos={returnPhotoUrls
                        .filter((u): u is string => !!u)
                        .map((url, i) => ({
                          url,
                          alt: `Check-out inspection photo ${i + 1}`,
                        }))}
                    />
                  </div>
                )}
              </div>
            </Section>
          )}

          <Section title="ACTIVITY">
            {auditEntries.length === 0 ? (
              <p className="text-sm text-stone">No activity yet.</p>
            ) : (
              <ul className="divide-y divide-fog/70 text-sm">
                {auditEntries.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <p className="price-mono text-xs font-semibold text-ink">{a.action}</p>
                      <p className="text-xs text-stone">{a.user?.email ?? "system"}</p>
                    </div>
                    <span className="text-xs text-stone">
                      {new Intl.DateTimeFormat("en-NZ", {
                        timeZone: "Pacific/Auckland",
                        timeStyle: "short",
                        dateStyle: "short",
                      }).format(a.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <aside className="space-y-4">
          <BookingActions
            bookingId={booking.id}
            reference={booking.reference}
            status={booking.status}
            paidAmount={booking.paidAmount}
            totalAmount={booking.totalAmount}
            paymentStatus={booking.paymentStatus}
            refundableAmount={refundableAmount}
            role={auth.role}
            vehicleName={
              booking.vehicle ? `${booking.vehicle.make} ${booking.vehicle.model}` : "Unallocated"
            }
            vehicleRego={booking.vehicle?.rego ?? "-"}
            vehicleOdometer={booking.vehicle?.odometer ?? 0}
            pickupOdometer={booking.pickupOdometer}
            pickupFuelLevel={booking.pickupFuelLevel}
            pickupDateIso={booking.pickupDate.toISOString()}
            returnDateIso={booking.returnDate.toISOString()}
          />
          <BookingCategoryEditor
            bookingId={booking.id}
            currentCategoryId={booking.categoryId ?? booking.vehicle?.categoryId ?? null}
            currentCategoryName={
              booking.category?.name ?? booking.vehicle?.category?.name ?? "Unassigned"
            }
            currentTotalAmount={booking.totalAmount}
            rentalDays={days}
            categories={categories}
            canWrite={auth.role !== "read_only"}
          />
          <BookingNotesEditor
            bookingId={booking.id}
            checkoutCustomerNotes={booking.customerNotes ?? ""}
            internalNotes={booking.notesInternal ?? ""}
            customerNotes={booking.notesCustomer ?? ""}
            role={auth.role}
          />
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_12px_30px_-18px_rgba(11,48,72,0.28)]">
      <div className="flex items-center justify-between border-b border-slate-200/80 bg-gradient-to-r from-[#f8fafc] to-white px-5 py-3.5">
        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#0B3048]">
          {title}
        </h2>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-slate-100 bg-[#f8fafc]/80 px-3.5 py-2.5">
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-[#0B3048] break-words">{value}</dd>
    </div>
  );
}

function Line({
  label,
  amount,
  positive,
}: {
  label: string;
  amount: number;
  positive?: boolean;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-stone">{label}</span>
      <span className={`price-mono ${positive ? "font-medium text-emerald-800" : "text-ink"}`}>
        {amount < 0 ? "-" : ""}
        {formatNZD(Math.abs(amount))}
      </span>
    </div>
  );
}
