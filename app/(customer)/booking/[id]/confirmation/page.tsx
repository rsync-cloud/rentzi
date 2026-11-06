import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { canAccessBooking } from "@/lib/booking-access";
import { getStripe } from "@/lib/stripe";
import { finalizeBooking } from "@/app/(customer)/booking/actions";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";
import { WhatsAppShare } from "@/components/booking/whatsapp-share";
import { getBusinessInfoCached } from "@/lib/settings";
import { ConfirmationCelebration } from "@/components/fun/confirmation-celebration";

export default async function ConfirmationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await canAccessBooking(id);
  if (!access) redirect("/booking/expired");

  let status = access.status;
  let finalizeError: string | null = null;

  if (status === "Reserved" && access.paymentIntentId) {
    try {
      const pi = await getStripe().paymentIntents.retrieve(access.paymentIntentId);
      if (pi.status === "succeeded") {
        const result = await finalizeBooking(id);
        if (result.ok) {
          status = "Confirmed";
        } else {
          finalizeError = result.error;
          console.error("[confirmation] finalize failed after successful payment:", {
            bookingId: id,
            piId: pi.id,
            piAmount: pi.amount,
            bookingTotal: access.totalAmount,
            error: result.error,
          });
        }
      }
    } catch (e) {
      console.error("[confirmation] PI retrieve failed:", e);
    }
  }

  const [booking, business] = await Promise.all([
    prisma.booking.findUnique({
      where: { id },
      include: {
        vehicle: { include: { category: true } },
        pickupLocation: true,
        returnLocation: true,
      },
    }),
    getBusinessInfoCached(),
  ]);
  if (!booking) redirect("/booking/expired");

  const contactEmail = business.email || "hello@ferndrive.co.nz";
  const contactPhone = business.phone;
  const telHref = contactPhone ? `tel:${contactPhone.replace(/\s/g, "")}` : null;

  if (finalizeError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 md:px-6">
        <p className="eyebrow text-error">PAYMENT ISSUE</p>
        <h1 className="mt-2 text-2xl text-ink">Payment received - confirmation failed</h1>
        <p className="mt-3 text-sm leading-relaxed text-stone">
          Your card was charged, but we could not confirm the booking. This is
          usually caused by a price change during the checkout flow. Please
          contact us so we can resolve it - a refund will be issued if the
          booking cannot be completed.
        </p>
        <dl className="mt-6 grid gap-2 rounded-sm border border-fog bg-white p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-stone">Reference</dt>
            <dd className="price-mono text-ink">{booking.reference}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-stone">Error</dt>
            <dd className="text-ink">{finalizeError}</dd>
          </div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          {telHref && contactPhone && (
            <a href={telHref} className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
              Call {contactPhone}
            </a>
          )}
          <a href={`mailto:${contactEmail}`} className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
            Email us
          </a>
        </div>
      </div>
    );
  }

  if (status === "Reserved") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 md:px-6">
        <p className="eyebrow text-bush">RESERVATION HELD</p>
        <h1 className="mt-2 font-display text-3xl text-ink md:text-4xl">
          We&apos;re holding this for you.
        </h1>
        <p className="mt-3 text-stone">
          Your reference is <strong className="price-mono text-ink">{booking.reference}</strong>.
          We&apos;ll call you within 24 hours to confirm availability and take payment.
          This hold expires on{" "}
          <strong className="text-ink">
            {booking.paymentDueAt ? fmtNZ(booking.paymentDueAt) : "shortly"}
          </strong>.
        </p>

        <dl className="mt-8 grid gap-3 rounded-sm border border-fog bg-white p-6 text-sm sm:grid-cols-2">
          <div><dt className="text-stone">Vehicle</dt><dd className="text-ink">{booking.vehicle?.make} {booking.vehicle?.model}</dd></div>
          <div><dt className="text-stone">Category</dt><dd className="text-ink">{booking.vehicle?.category.name}</dd></div>
          <div><dt className="text-stone">Pickup</dt><dd className="text-ink">{fmtNZ(booking.pickupDate)} at {fmtNZTime(booking.pickupDate)}</dd></div>
          <div><dt className="text-stone">Return</dt><dd className="text-ink">{fmtNZ(booking.returnDate)} at {fmtNZTime(booking.returnDate)}</dd></div>
          <div><dt className="text-stone">Location</dt><dd className="text-ink">{booking.pickupLocation.name}</dd></div>
          <div><dt className="text-stone">Estimated total</dt><dd className="price-mono text-ink">{formatNZD(booking.totalAmount)}</dd></div>
        </dl>

        <div className="mt-8 rounded-sm border border-fog bg-bone p-6">
          <p className="eyebrow">WHAT HAPPENS NEXT</p>
          <ul className="mt-2 space-y-1 text-sm text-stone">
            <li>- We&apos;ll call you within 24 hours to confirm</li>
            <li>- You can still pay online now to lock it in instantly</li>
            <li>- If the hold expires without contact, the vehicle is released</li>
          </ul>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href={`/booking/${booking.id}/payment`}
            className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
          >
            Pay now to confirm instantly
          </Link>
          <Link
            href={`/booking/${booking.id}/cancel`}
            className="rounded-sm border border-fog px-5 py-2.5 text-sm font-medium text-stone hover:border-error hover:text-error"
          >
            Cancel reservation
          </Link>
        </div>
      </div>
    );
  }

  if (status !== "Confirmed") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 md:px-6">
        <p className="eyebrow">PAYMENT</p>
        <h1 className="mt-2 text-2xl text-ink">Payment is processing</h1>
        <p className="mt-3 text-sm text-stone">
          We&apos;re confirming your payment with Stripe. This page will refresh once
          it&apos;s done. If you&apos;ve been waiting more than a minute,{" "}
          <a href={`/booking/${id}/confirmation`} className="text-rust underline">refresh</a>.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 md:px-6">
      <ConfirmationCelebration bookingId={booking.id} />
      <p className="eyebrow text-success">BOOKING CONFIRMED</p>
      <h1 className="mt-2 font-display text-3xl text-ink md:text-4xl">
        You&apos;re booked.
      </h1>
      <p className="mt-3 text-stone">
        Your reference is <strong className="price-mono text-ink">{booking.reference}</strong>.
        We&apos;ve emailed the details to {booking.guestEmail}.
      </p>

      <dl className="mt-8 grid gap-3 rounded-sm border border-fog bg-white p-6 text-sm sm:grid-cols-2">
        <div><dt className="text-stone">Vehicle</dt><dd className="text-ink">{booking.vehicle?.make} {booking.vehicle?.model}</dd></div>
        <div><dt className="text-stone">Category</dt><dd className="text-ink">{booking.vehicle?.category.name}</dd></div>
        <div><dt className="text-stone">Pickup</dt><dd className="text-ink">{fmtNZ(booking.pickupDate)} at {fmtNZTime(booking.pickupDate)}</dd></div>
        <div><dt className="text-stone">Return</dt><dd className="text-ink">{fmtNZ(booking.returnDate)} at {fmtNZTime(booking.returnDate)}</dd></div>
        <div><dt className="text-stone">Location</dt><dd className="text-ink">{booking.pickupLocation.name}</dd></div>
        <div><dt className="text-stone">Total paid</dt><dd className="price-mono text-ink">{formatNZD(booking.paidAmount)}</dd></div>
        {booking.paymentStatus === "deposit_paid" && (
          <div className="sm:col-span-2 rounded-sm border border-bush/40 bg-bush/5 p-3">
            <p className="text-xs font-medium text-bush">DEPOSIT PAID - BALANCE DUE AT PICKUP</p>
            <p className="mt-1 text-sm text-ink">
              Balance: <span className="price-mono font-medium">{formatNZD(booking.totalAmount - booking.paidAmount)}</span>
            </p>
          </div>
        )}
      </dl>

      <div className="mt-8 rounded-sm border border-fog bg-bone p-6">
        <p className="eyebrow">WHAT TO BRING</p>
        <ul className="mt-2 space-y-1 text-sm text-stone">
          <li>- Your driver licence (must match the booking name)</li>
          <li>- A card for the bond if applicable</li>
          <li>- This booking reference: <strong className="price-mono text-ink">{booking.reference}</strong></li>
        </ul>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href={`/booking/${booking.id}/receipt`}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
        >
          View / print receipt
        </Link>
        <WhatsAppShare
          bookingId={booking.id}
          reference={booking.reference}
          vehicleName={`${booking.vehicle?.make ?? ""} ${booking.vehicle?.model ?? ""}`.trim()}
          pickupDateStr={fmtNZ(booking.pickupDate)}
          returnDateStr={fmtNZ(booking.returnDate)}
        />
        <Link
          href={`/booking/${booking.id}/cancel`}
          className="rounded-sm border border-fog px-5 py-2.5 text-sm font-medium text-stone hover:border-error hover:text-error"
        >
          Cancel booking
        </Link>
      </div>
    </div>
  );
}
