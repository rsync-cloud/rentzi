import Link from "next/link";

export const metadata = { title: "Inquiry received" };

export default async function InquiryThankYouPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const sp = await searchParams;

  return (
    <article className="mx-auto max-w-[760px] px-4 py-14 md:px-6 md:py-20">
      <div className="rounded-2xl border border-fog bg-white p-7 shadow-sm sm:p-10">
        <span className="inline-block rounded-full bg-bush/15 px-3 py-1 text-xs font-semibold text-bush">
          Inquiry logged
        </span>
        <p className="eyebrow mt-4">VEHICLE INQUIRY</p>
        <h1 className="mt-2 text-ink">We have received your request.</h1>
        <p className="mt-3 text-sm leading-relaxed text-stone sm:text-base">
          Our team will check availability and vehicle options for your dates and
          follow up using your contact details.
        </p>

        {sp.ref && (
          <div className="mt-5 rounded-xl border border-fog bg-bone/60 px-4 py-3 text-xs">
            <span className="text-stone">Reference: </span>
            <span className="price-mono font-semibold text-ink">{sp.ref}</span>
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3 border-t border-fog pt-6">
          <Link
            href="/search"
            className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rust-dark"
          >
            Search instant availability
          </Link>
          <Link
            href="/fleet"
            className="rounded-xl border border-ink bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
          >
            Browse the fleet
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
