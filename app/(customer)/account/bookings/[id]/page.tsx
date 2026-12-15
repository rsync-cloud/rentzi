export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { ReviewSubmissionForm } from "@/components/customer/review-submission-form";

export const metadata = { title: "Booking detail" };

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomer();
  if (!auth.ok) return null;
  if (!auth.customer) notFound();

  const { id } = await params;
  const booking = await prisma.booking.findFirst({
    where: {
      id,
      OR: [
        { customerId: auth.customer.id },
        { guestEmail: auth.user.email },
      ],
    },
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
      payments: true,
      refunds: true,
    },
  });
  if (!booking) notFound();

  const now = new Date();
  const canCancel = booking.status === "Confirmed" || booking.status === "Reserved";
  const isPast = booking.status === "Returned" || booking.status === "Closed" || booking.returnDate < now;
  const alreadyReviewed = isPast
    ? (await prisma.review.count({ where: { customerId: auth.customer.id, bookingId: booking.id } })) > 0
    : false;
  const canReview = isPast && booking.status !== "Cancelled" && !alreadyReviewed;
  const canShowReceipt = booking.status !== "Cancelled" && booking.status !== "Reserved";
  const driver = (booking.driverJson ?? {}) as Record<string, string>;

  return (
    <div className="space-y-6">
      <Link href="/account/bookings" className="text-xs text-stone hover:text-ink">← All bookings</Link>

      <header>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">BOOKING {booking.reference}</p>
            <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
              {booking.vehicle?.make} {booking.vehicle?.model ?? "Vehicle TBC"}
            </h1>
            <p className="mt-1 text-sm text-stone">
              {booking.vehicle?.category.name} · <span className="uppercase">{booking.status}</span>
            </p>
          </div>
          <p className="price-mono text-xl text-ink">{formatNZD(booking.totalAmount)}</p>
        </div>
      </header>

      <section className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-3">DETAILS</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-stone">Pickup</dt><dd className="text-ink">{fmtNZ(booking.pickupDate)} at {fmtNZTime(booking.pickupDate)}</dd><dd className="text-xs text-stone">{booking.pickupLocation.name} - {booking.pickupLocation.address}</dd></div>
          <div><dt className="text-stone">Return</dt><dd className="text-ink">{fmtNZ(booking.returnDate)} at {fmtNZTime(booking.returnDate)}</dd><dd className="text-xs text-stone">{booking.returnLocation.name} - {booking.returnLocation.address}</dd></div>
          {driver.firstName && (
            <div><dt className="text-stone">Driver</dt><dd className="text-ink">{driver.firstName} {driver.lastName}</dd><dd className="text-xs text-stone">{driver.licenceNumber}</dd></div>
          )}
          <div><dt className="text-stone">Reference</dt><dd className="price-mono text-ink">{booking.reference}</dd></div>
        </dl>
      </section>

      <section className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-3">PAYMENT</p>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-stone">Total</dt><dd className="price-mono text-ink">{formatNZD(booking.totalAmount)}</dd></div>
          <div className="flex justify-between"><dt className="text-stone">Paid</dt><dd className="price-mono text-ink">{formatNZD(booking.paidAmount)}</dd></div>
          {booking.gstAmount > 0 && <div className="flex justify-between text-xs"><dt className="text-stone">GST included</dt><dd className="price-mono text-stone">{formatNZD(booking.gstAmount)}</dd></div>}
          {booking.refunds.map((r) => (
            <div key={r.id} className="flex justify-between text-xs"><dt className="text-success">Refund</dt><dd className="price-mono text-success">−{formatNZD(r.amount)}</dd></div>
          ))}
        </dl>
      </section>

      {booking.customerNotes && (
        <section className="rounded-sm border border-fog bg-white p-5">
          <p className="eyebrow mb-2">YOUR NOTES</p>
          <p className="text-sm text-stone">{booking.customerNotes}</p>
        </section>
      )}

      <section className="flex flex-wrap gap-3">
        {canShowReceipt && (
          <Link href={`/booking/${booking.id}/receipt`} className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
            View receipt
          </Link>
        )}
        {canCancel && (
          <Link href={`/booking/${booking.id}/cancel`} className="rounded-sm border border-error px-5 py-2.5 text-sm font-medium text-error hover:bg-error hover:text-white">
            Cancel booking
          </Link>
        )}
        <Link href="/fleet" className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
          Book again
        </Link>
      </section>

      {canReview && (
        <section className="rounded-sm border border-sage/40 bg-sage/5 p-5">
          <p className="eyebrow mb-3">HOW WAS YOUR RENTAL?</p>
          <ReviewSubmissionForm bookingId={booking.id} />
        </section>
      )}

      {alreadyReviewed && (
        <section className="rounded-sm border border-fog bg-white p-5">
          <p className="eyebrow mb-2">YOUR REVIEW</p>
          <p className="text-sm text-stone">Thanks - your review is with us for moderation.</p>
        </section>
      )}
    </div>
  );
}
