import Link from "next/link";

export const metadata = { title: "Not found" };

export default function CustomerNotFound() {
  return (
    <div className="mx-auto max-w-[1520px] px-4 py-20 md:px-6 md:py-32">
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow text-rust">404 · OFF THE MAP</p>
        <h1 className="mt-4 font-display text-3xl leading-tight text-ink md:text-5xl">
          This page took a wrong turn.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone">
          We couldn&apos;t find what you were looking for. It may have moved,
          or the link might be broken. No harm done - let&apos;s get you back on the road.
        </p>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
          >
            Back to home
          </Link>
          <Link
            href="/fleet"
            className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-bone"
          >
            Browse the fleet
          </Link>
          <Link
            href="/contact"
            className="rounded-sm border border-fog px-5 py-2.5 text-sm font-medium text-stone transition-colors hover:border-stone hover:text-ink"
          >
            Contact us
          </Link>
        </div>

        <div className="mt-16 rounded-sm border border-fog bg-bone p-6">
          <p className="eyebrow mb-2">POPULAR PAGES</p>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            <li>
              <Link href="/search" className="text-ink hover:text-rust">
                → Search availability
              </Link>
            </li>
            <li>
              <Link href="/quote" className="text-ink hover:text-rust">
                → Get an instant quote
              </Link>
            </li>
            <li>
              <Link href="/locations" className="text-ink hover:text-rust">
                → Auckland & Hamilton locations
              </Link>
            </li>
            <li>
              <Link href="/insurance" className="text-ink hover:text-rust">
                → Insurance cover options
              </Link>
            </li>
            <li>
              <Link href="/reviews" className="text-ink hover:text-rust">
                → Customer reviews
              </Link>
            </li>
            <li>
              <Link href="/inquire" className="text-ink hover:text-rust">
                → Make a vehicle inquiry
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
