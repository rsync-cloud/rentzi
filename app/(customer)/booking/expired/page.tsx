export const dynamic = "force-dynamic";
import Link from "next/link";

export const metadata = { title: "Booking link expired" };

export default function BookingExpiredPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 md:px-6 md:py-24">
      <p className="eyebrow">BOOKING LINK</p>
      <h1 className="mt-2 font-display text-3xl text-ink md:text-4xl">
        We couldn&apos;t verify access to this booking.
      </h1>
      <p className="mt-4 text-stone">
        This can happen if you&apos;re using an old link, opened the booking in
        a different browser, or if the link has expired.
      </p>

      <div className="mt-8 rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow mb-2">HOW TO GET BACK IN</p>
        <ul className="space-y-3 text-sm text-stone">
          <li>
            <strong className="text-ink">If you have an account:</strong>{" "}
            <Link href="/login" className="text-rust underline">sign in</Link>{" "}
            and open the booking from your account dashboard.
          </li>
          <li>
            <strong className="text-ink">If you have a confirmation email:</strong>{" "}
            click the link inside it - that generates a fresh access token.
          </li>
          <li>
            <strong className="text-ink">If you need to speak to us:</strong>{" "}
            <Link href="/contact" className="text-rust underline">send us a message</Link>{" "}
            or call the number on your booking confirmation.
          </li>
        </ul>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/login"
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
        >
          Sign in
        </Link>
        <Link
          href="/contact"
          className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
        >
          Contact us
        </Link>
        <Link
          href="/"
          className="rounded-sm border border-fog px-5 py-2.5 text-sm font-medium text-stone hover:border-stone hover:text-ink"
        >
          Start a new booking
        </Link>
      </div>
    </div>
  );
}
