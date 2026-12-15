export const dynamic = "force-dynamic";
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
import { DEFAULT_PHONE } from "@/lib/location-links";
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
        category: true,
        pickupLocation: true,
        returnLocation: true,
      },
    }),
    getBusinessInfoCached(),
  ]);
  if (!booking) redirect("/booking/expired");

  const effectiveCategory = booking.category ?? booking.vehicle?.category ?? null;
  const vehicleDisplay = booking.vehicle
    ? `${booking.vehicle.make} ${booking.vehicle.model}`
    : (effectiveCategory?.name ?? "Category booking");

  const contactEmail = business.email || "hello@rentzi.co.nz";
  const contactPhone = business.phone || DEFAULT_PHONE;
  const telHref = `tel:${contactPhone.replace(/\s+/g, "")}`;

  if (finalizeError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 md:px-6">
        <div className="rounded-2xl border border-error/40 bg-white p-7 shadow-sm">
          <p className="eyebrow text-error">PAYMENT ISSUE</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink">
            Payment received - confirmation failed
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone">
            Your payment went through, but we could not finalize the booking automatically.
            Contact us with your reference so we can resolve this promptly.
          </p>
          <dl className="mt-6 grid gap-2 rounded-xl border border-fog bg-bone p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone">Reference</dt>
              <dd className="price-mono font-semibold text-ink">{booking.reference}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone">Error</dt>
              <dd className="text-ink">{finalizeError}</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={telHref}
              className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white hover:bg-rust-dark"
            >
              📞 Call {contactPhone}
            </a>
            <a
              href={`mailto:${contactEmail}`}
              className="rounded-xl border border-ink px-5 py-2.5 text-sm font-semibold text-ink hover:bg-ink hover:text-bone"
            >
              Email us
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (status === "Reserved") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 md:px-6">
        <div className="rounded-2xl border border-fog bg-white p-7 shadow-md">
          <p className="eyebrow text-bush">RESERVATION HELD</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-ink md:text-4xl">
            We are holding this for you.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone">
            Reference:{" "}
            <strong className="price-mono text-ink">{booking.reference}</strong>. We will
            reach out within 24 hours to confirm and complete payment. Hold expires{" "}
            <strong className="text-ink">
              {booking.paymentDueAt ? fmtNZ(booking.paymentDueAt) : "shortly"}
            </strong>
            .
          </p>

          <dl className="mt-6 grid gap-4 rounded-xl border border-fog bg-bone/60 p-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-stone">Category / Vehicle</dt>
              <dd className="mt-0.5 font-semibold text-ink">{vehicleDisplay}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Category</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {effectiveCategory?.name ?? "Standard"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Pickup</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {fmtNZ(booking.pickupDate)} at {fmtNZTime(booking.pickupDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Return</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {fmtNZ(booking.returnDate)} at {fmtNZTime(booking.returnDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Location</dt>
              <dd className="mt-0.5 font-medium text-ink">
                📍 {booking.pickupLocation.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Estimated total</dt>
              <dd className="price-mono mt-0.5 text-base font-semibold text-ink">
                {formatNZD(booking.totalAmount)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 rounded-xl border border-fog bg-bone p-5">
            <p className="eyebrow">WHAT HAPPENS NEXT</p>
            <ul className="mt-2 space-y-1.5 text-xs text-stone">
              <li>- We will contact you within 24 hours to confirm your booking</li>
              <li>- You can also pay online now to confirm immediately</li>
              <li>- Unconfirmed holds release automatically once the hold expires</li>
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/booking/${booking.id}/payment`}
              className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white hover:bg-rust-dark"
            >
              Pay now to confirm instantly
            </Link>
            <a
              href={`/api/bookings/${booking.id}/pdf`}
              className="rounded-xl border border-bush bg-bush/5 px-5 py-2.5 text-sm font-semibold text-bush hover:bg-bush hover:text-bone"
            >
              Download Reservation PDF
            </a>
            <Link
              href={`/booking/${booking.id}/cancel`}
              className="rounded-xl border border-fog bg-white px-5 py-2.5 text-sm font-semibold text-stone hover:border-error hover:text-error"
            >
              Cancel reservation
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status !== "Confirmed") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 md:px-6">
        <div className="rounded-2xl border border-fog bg-white p-7 shadow-2xs">
          <p className="eyebrow">PAYMENT</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink">Payment is processing</h1>
          <p className="mt-3 text-sm text-stone">
            Confirming your payment. Refresh if this takes more than a moment:{" "}
            <a href={`/booking/${id}/confirmation`} className="font-semibold text-rust underline">
              Refresh status
            </a>
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 md:px-6">
      <div className="rounded-2xl border border-fog bg-white p-7 shadow-md">
        <ConfirmationCelebration bookingId={booking.id} />
        <p className="eyebrow text-success">BOOKING CONFIRMED</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-ink md:text-4xl">
          You are booked.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone">
          Reference:{" "}
          <strong className="price-mono text-ink">{booking.reference}</strong>. Details
          sent to <strong className="text-ink">{booking.guestEmail}</strong>.
        </p>

        <dl className="mt-6 grid gap-4 rounded-xl border border-fog bg-bone/60 p-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-stone">Category / Vehicle</dt>
            <dd className="mt-0.5 font-semibold text-ink">{vehicleDisplay}</dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Category</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {effectiveCategory?.name ?? "Standard"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Pickup</dt>
            <dd className="mt-0.5 font-medium text-ink">
              {fmtNZ(booking.pickupDate)} at {fmtNZTime(booking.pickupDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Return</dt>
            <dd className="mt-0.5 font-medium text-ink">
              {fmtNZ(booking.returnDate)} at {fmtNZTime(booking.returnDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Location</dt>
            <dd className="mt-0.5 font-medium text-ink">
              📍 {booking.pickupLocation.name}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-stone">Total paid</dt>
            <dd className="price-mono mt-0.5 text-base font-semibold text-ink">
              {formatNZD(booking.paidAmount)}
            </dd>
          </div>
          {booking.paymentStatus === "deposit_paid" && (
            <div className="rounded-xl border border-bush/40 bg-bush/5 p-3.5 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-bush">
                DEPOSIT PAID - BALANCE DUE AT PICKUP
              </p>
              <p className="mt-1 text-sm font-medium text-ink">
                Remaining balance:{" "}
                <span className="price-mono font-semibold">
                  {formatNZD(booking.totalAmount - booking.paidAmount)}
                </span>
              </p>
            </div>
          )}
        </dl>

        <div className="mt-6 rounded-xl border border-fog bg-bone p-5">
          <p className="eyebrow">WHAT TO BRING</p>
          <ul className="mt-2 space-y-1.5 text-xs text-stone">
            <li>- Valid driver licence matching the primary driver name</li>
            <li>- Payment card for bond if applicable</li>
            <li>
              - Booking reference:{" "}
              <strong className="price-mono text-ink">{booking.reference}</strong>
            </li>
          </ul>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={`/api/bookings/${booking.id}/pdf`}
            className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white hover:bg-rust-dark"
          >
            Download Booking PDF
          </a>
          <Link
            href={`/booking/${booking.id}/receipt`}
            className="rounded-xl border border-ink bg-white px-5 py-2.5 text-sm font-semibold text-ink hover:bg-ink hover:text-bone"
          >
            View / print receipt
          </Link>
          <WhatsAppShare
            bookingId={booking.id}
            reference={booking.reference}
            vehicleName={vehicleDisplay}
            pickupDateStr={fmtNZ(booking.pickupDate)}
            returnDateStr={fmtNZ(booking.returnDate)}
          />
          <Link
            href={`/booking/${booking.id}/cancel`}
            className="rounded-xl border border-fog bg-white px-5 py-2.5 text-sm font-semibold text-stone hover:border-error hover:text-error"
          >
            Cancel booking
          </Link>
        </div>
      </div>
    </div>
  );
}
