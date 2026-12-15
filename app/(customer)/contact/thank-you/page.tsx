export const dynamic = "force-dynamic";
import Link from "next/link";

export const metadata = { title: "Message received" };

export default function ContactThankYouPage() {
  return (
    <article className="mx-auto max-w-[760px] px-4 py-14 md:px-6 md:py-20">
      <div className="rounded-2xl border border-fog bg-white p-7 shadow-sm sm:p-10">
        <span className="inline-block rounded-full bg-success/15 px-3 py-1 text-xs font-semibold text-success">
          Message sent
        </span>
        <p className="eyebrow mt-4">CONTACT</p>
        <h1 className="mt-2 text-ink">Thanks - we have your message.</h1>
        <p className="mt-3 text-sm leading-relaxed text-stone sm:text-base">
          Our team will get back to you as soon as possible during branch opening
          hours. If your trip is urgent, give us a call directly.
        </p>

        <div className="mt-8 flex flex-wrap gap-3 border-t border-fog pt-6">
          <Link
            href="/fleet"
            className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rust-dark"
          >
            Browse the fleet
          </Link>
          <Link
            href="/locations"
            className="rounded-xl border border-ink bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
          >
            View branch hours
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-fog bg-bone/60 px-5 py-2.5 text-sm font-semibold text-stone transition-colors hover:border-stone hover:text-ink"
          >
            Back to home
          </Link>
        </div>
      </div>
    </article>
  );
}
