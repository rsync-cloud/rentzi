export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { fmtNZ } from "@/lib/nz-time";
import { PublicReviewForm } from "@/components/customer/public-review-form";

export const metadata = { title: "Leave a review" };

export default async function PublicReviewPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const booking = await prisma.booking.findUnique({
    where: { reviewToken: token },
    include: {
      vehicle: true,
      customer: { select: { firstName: true, lastName: true } },
    },
  });

  if (!booking) notFound();
  if (booking.status !== "Returned" && booking.status !== "Closed") {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <p className="eyebrow">REVIEW</p>
        <h1 className="mt-2 text-2xl text-ink">This rental isn't complete yet</h1>
        <p className="mt-3 text-sm text-stone">
          You can leave a review once your rental has been returned. We'll email
          you a link at that point.
        </p>
        <Link href="/" className="mt-6 inline-block rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
          Back to home
        </Link>
      </div>
    );
  }

  const existing = await prisma.review.findFirst({
    where: { bookingId: booking.id },
  });

  if (existing) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <p className="eyebrow text-success">REVIEW RECEIVED</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink md:text-3xl">
          Thank you for sharing your story!
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone">
          We genuinely appreciate you taking the time to review booking{" "}
          <span className="price-mono font-medium text-ink">{booking.reference}</span>.
          Your feedback helps us keep our fleet spotless and helps fellow travellers
          book with confidence.
        </p>
        <div className="mt-6 rounded-xl border border-fog bg-white p-5">
          <p className="text-sm font-semibold text-ink">
            Unlock member perks on your next trip
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone">
            Create a free Rentzi account to manage your bookings in one place,
            rebook faster, and receive exclusive member discounts.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-block rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
            >
              Sign up free
            </Link>
            <Link
              href="/fleet"
              className="inline-block rounded-sm border border-fog bg-bone px-5 py-2.5 text-sm font-medium text-ink hover:bg-fog/40"
            >
              Explore fleet
            </Link>
          </div>
        </div>
        <Link
          href="/"
          className="mt-6 inline-block text-sm font-medium text-stone hover:text-ink"
        >
          ← Back to home
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <p className="eyebrow">REVIEW</p>
      <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
        How was the {booking.vehicle ? `${booking.vehicle.make} ${booking.vehicle.model}` : "rental"}?
      </h1>
      <p className="mt-2 text-sm text-stone">
        Booking <span className="price-mono">{booking.reference}</span>
        {" · "}
        {fmtNZ(booking.pickupDate)} - {fmtNZ(booking.returnDate)}
      </p>

      <div className="mt-8 rounded-sm border border-fog bg-white p-6">
        <PublicReviewForm
          token={token}
          reviewFor={`${booking.customer?.firstName ?? ""} ${booking.customer?.lastName ?? ""}`.trim() || "your rental"}
        />
      </div>
    </div>
  );
}
