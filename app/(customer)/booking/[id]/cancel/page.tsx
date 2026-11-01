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
      },
    }),
    getBusinessInfoCached(),
  ]);
  if (!booking || !booking.vehicle) notFound();

  const contactEmail = business.email || "hello@ferndrive.co.nz";
  const contactPhone = business.phone;

  if (access.status === "Cancelled") {
    return (
      <div className="mx-auto max-w-xl px-6 py-16">
        <p className="eyebrow">ALREADY CANCELLED</p>
        <h1 className="mt-2 text-2xl text-ink">This booking has been cancelled</h1>
        <p className="mt-3 text-sm text-stone">
          Reference <span className="price-mono">{booking.reference}</span>.
          {booking.cancelledAt && ` Cancelled ${new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium" }).format(booking.cancelledAt)}.`}
        </p>
        <p className="mt-6">
          <Link href="/" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
            Back to home
          </Link>
        </p>
      </div>
    );
  }

  if (access.status !== "Confirmed" && access.status !== "Reserved") {
    return (
      <div className="mx-auto max-w-xl px-6 py-16">
        <p className="eyebrow">CANNOT CANCEL</p>
        <h1 className="mt-2 text-2xl text-ink">This booking can&apos;t be cancelled online</h1>
        <p className="mt-3 text-sm text-stone">
          Current status: <strong>{booking.status}</strong>. Please contact us at{" "}
          <a href={`mailto:${contactEmail}`} className="text-rust hover:underline">{contactEmail}</a>
          {contactPhone && (
            <>
              {" "}or{" "}
              <a href={`tel:${contactPhone.replace(/\s/g, "")}`} className="text-rust hover:underline">{contactPhone}</a>
            </>
          )}.
        </p>
      </div>
    );
  }

  const hoursUntilPickup = (booking.pickupDate.getTime() - Date.now()) / 3_600_000;
  if (hoursUntilPickup < 0) {
    return (
      <div className="mx-auto max-w-xl px-6 py-16">
        <p className="eyebrow">CANNOT CANCEL</p>
        <h1 className="mt-2 text-2xl text-ink">Pickup has already occurred</h1>
        <p className="mt-3 text-sm text-stone">
          Please contact us directly at{" "}
          <a href={`mailto:${contactEmail}`} className="text-rust hover:underline">{contactEmail}</a>
          {contactPhone && (
            <>
              {" "}or{" "}
              <a href={`tel:${contactPhone.replace(/\s/g, "")}`} className="text-rust hover:underline">{contactPhone}</a>
            </>
          )}.
        </p>
      </div>
    );
  }

  const policy = await getCancellationPolicy();
  const sorted = [...policy.tiers].sort((a, b) => b.minHoursBefore - a.minHoursBefore);
  const tier = sorted.find((t) => hoursUntilPickup >= t.minHoursBefore);
  const refundAmount = tier ? Math.round((booking.paidAmount * tier.refundPercent) / 100) : 0;

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <p className="eyebrow">CANCEL BOOKING</p>
      <h1 className="mt-2 text-3xl text-ink">Cancel your booking?</h1>
      <p className="mt-3 text-sm text-stone">
        Reference <span className="price-mono">{booking.reference}</span> -{" "}
        {booking.vehicle.make} {booking.vehicle.model}
      </p>

      <div className="mt-8 rounded-sm border border-fog bg-white p-6">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-stone">Amount paid</dt>
            <dd className="price-mono text-ink">{formatNZD(booking.paidAmount)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-stone">Time until pickup</dt>
            <dd className="text-ink">{Math.floor(hoursUntilPickup)} hours</dd>
          </div>
          {tier && (
            <div className="flex justify-between border-t border-fog pt-2">
              <dt className="text-stone">Policy tier</dt>
              <dd className="text-ink">{tier.label} ({tier.refundPercent}% refund)</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-fog pt-2 font-medium">
            <dt className="text-ink">Refund amount</dt>
            <dd className="price-mono text-ink">{formatNZD(refundAmount)}</dd>
          </div>
        </dl>
      </div>

      <p className="mt-4 text-xs text-stone">
        Refunds are returned to the original payment method within 5-10 business days.
        {refundAmount > 0 && " Once issued, the refund cannot be reversed."}
      </p>

      <div className="mt-8">
        <CancelForm bookingId={booking.id} refundAmount={refundAmount} />
      </div>

      <p className="mt-6 text-xs text-stone">
        Changed your mind?{" "}
        <Link href={`/booking/${booking.id}/confirmation`} className="text-rust hover:underline">
          Keep my booking
        </Link>
      </p>
    </div>
  );
}
