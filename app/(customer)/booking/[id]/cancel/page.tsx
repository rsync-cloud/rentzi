export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { getCancellationPolicy, getBusinessInfoCached } from "@/lib/settings";
import { CancelForm } from "@/components/booking/cancel-form";
import { formatNZD } from "@/lib/format";

export const metadata = { title: "Cancel booking" };

export default async function CancelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");

  const [booking, business] = await Promise.all([
    prisma.booking.findUnique({
      where: { id },
      include: {
        vehicle: { include: { category: true } },
        category: true,
      },
    }),
    getBusinessInfoCached(),
  ]);
  if (!booking || (!booking.vehicle && !booking.category)) notFound();

  const contactEmail = business.email || "hello@rentzi.co.nz";
  const contactPhone = business.phone;

  if (access.status === "Cancelled") {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-fog bg-white p-6 shadow-xs sm:p-8">
          <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-900">
            Cancelled
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            This booking has been cancelled
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-stone">
            Reference <span className="price-mono font-semibold text-ink">{booking.reference}</span>
            {booking.cancelledAt &&
              ` · Cancelled ${new Intl.DateTimeFormat("en-NZ", {
                timeZone: "Pacific/Auckland",
                dateStyle: "medium",
              }).format(booking.cancelledAt)}`}
            .
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
            >
              Back to home
            </Link>
            <Link
              href={`/booking/${booking.id}/confirmation`}
              className="inline-flex items-center justify-center rounded-full border border-fog bg-bone px-5 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-fog/70"
            >
              View booking summary
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (access.status !== "Confirmed" && access.status !== "Reserved") {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-fog bg-white p-6 shadow-xs sm:p-8">
          <p className="eyebrow text-rust">CANNOT CANCEL ONLINE</p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
            This booking can&apos;t be cancelled online
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone">
            Current status: <strong className="text-ink">{booking.status}</strong>. Please contact our team at{" "}
            <a href={`mailto:${contactEmail}`} className="font-semibold text-rust hover:underline">
              {contactEmail}
            </a>
            {contactPhone && (
              <>
                {" "}
                or{" "}
                <a
                  href={`tel:${contactPhone.replace(/\s/g, "")}`}
                  className="font-semibold text-rust hover:underline"
                >
                  {contactPhone}
                </a>
              </>
            )}
            .
          </p>
        </div>
      </div>
    );
  }

  const hoursUntilPickup = (booking.pickupDate.getTime() - Date.now()) / 3_600_000;
  if (hoursUntilPickup < 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-fog bg-white p-6 shadow-xs sm:p-8">
          <p className="eyebrow text-rust">PICKUP PASSED</p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
            Pickup has already occurred
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone">
            Online cancellation is unavailable after the scheduled pickup time. Please reach out at{" "}
            <a href={`mailto:${contactEmail}`} className="font-semibold text-rust hover:underline">
              {contactEmail}
            </a>
            {contactPhone && (
              <>
                {" "}
                or{" "}
                <a
                  href={`tel:${contactPhone.replace(/\s/g, "")}`}
                  className="font-semibold text-rust hover:underline"
                >
                  {contactPhone}
                </a>
              </>
            )}
            .
          </p>
        </div>
      </div>
    );
  }

  const policy = await getCancellationPolicy();
  const sorted = [...policy.tiers].sort((a, b) => b.minHoursBefore - a.minHoursBefore);
  const matchedTier = sorted.find((t) => hoursUntilPickup >= t.minHoursBefore);
  const lowestTier = sorted[sorted.length - 1];
  const tier =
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
  const refundAmount = Math.round((booking.paidAmount * tier.refundPercent) / 100);
  const vehicleTitle = booking.vehicle
    ? `${booking.vehicle.make} ${booking.vehicle.model}`
    : (booking.category?.name ?? "Category booking");

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="mb-6">
        <Link
          href={`/booking/${booking.id}/confirmation`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone transition-colors hover:text-ink"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to booking confirmation</span>
        </Link>
      </div>

      <div className="space-y-6 rounded-3xl border border-fog bg-white p-6 shadow-xs sm:p-8">
        <div>
          <p className="eyebrow text-rust">CANCEL BOOKING</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Cancel your booking?
          </h1>
          <p className="mt-2 text-sm text-stone">
            Reference <span className="price-mono font-semibold text-ink">{booking.reference}</span> &middot;{" "}
            <span className="font-medium text-ink">{vehicleTitle}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-fog bg-bone/60 p-5">
          <p className="eyebrow mb-3 text-stone">REFUND CALCULATION</p>
          <dl className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-stone">Amount paid to date</dt>
              <dd className="price-mono font-medium text-ink">{formatNZD(booking.paidAmount)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-stone">Time until pickup</dt>
              <dd className="font-medium text-ink">{Math.floor(hoursUntilPickup)} hours</dd>
            </div>
            {tier && (
              <div className="flex items-center justify-between">
                <dt className="text-stone">Applicable policy tier</dt>
                <dd className="font-medium text-ink">
                  {tier.label} ({tier.refundPercent}% refund)
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-fog pt-3">
              <dt className="font-semibold text-ink">Estimated refund</dt>
              <dd className="price-mono text-lg font-bold text-bush">{formatNZD(refundAmount)}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-950">
          {refundAmount > 0
            ? "Refunds are processed back to your original payment method within 5–10 business days. Once confirmed, cancellation cannot be undone."
            : booking.paidAmount > 0
              ? `This booking is inside the non-refundable notice window (${tier.label} - 0% refund). Confirming below will cancel your booking and release the vehicle immediately with $0.00 refund.`
              : "No payment has been captured on this reservation. Confirming below will cancel your hold and release the vehicle immediately."}
        </div>

        <CancelForm bookingId={booking.id} refundAmount={refundAmount} />
      </div>
    </div>
  );
}
