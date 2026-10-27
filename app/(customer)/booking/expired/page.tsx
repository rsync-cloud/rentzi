import Link from "next/link";

export default function ExpiredPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center md:px-6">
      <p className="eyebrow">BOOKING</p>
      <h1 className="mt-2 text-2xl text-ink">This booking link has expired</h1>
      <p className="mt-3 text-sm text-stone">
        Booking drafts are held for 24 hours. Start a new booking to continue.
      </p>
      <Link href="/" className="mt-6 inline-block rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
        Start a new booking
      </Link>
    </div>
  );
}
