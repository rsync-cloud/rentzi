import Link from "next/link";

export const metadata = { title: "Thank you" };

export default async function ThankYouPage({
  searchParams,
}: {
  searchParams: Promise<{ phone?: string }>;
}) {
  const sp = await searchParams;
  const phone = sp.phone ?? "the number you provided";

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 md:px-6 md:py-28">
      <p className="eyebrow text-success">INQUIRY RECEIVED</p>
      <h1 className="mt-3 font-display text-3xl text-ink md:text-4xl">
        We&rsquo;ve got your request.
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-stone">
        We&rsquo;ll call you back within one business hour on{" "}
        <span className="price-mono text-ink">{phone}</span>.
      </p>
      <p className="mt-3 text-sm text-stone">
        In the meantime, you can browse the fixed fleet or read more about our insurance.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/fleet" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
          Browse the fleet
        </Link>
        <Link href="/" className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
          Back to home
        </Link>
      </div>

      <p className="mt-10 text-xs text-stone">
        Need to reach us sooner? Auckland: <a href="tel:095550100" className="text-rust hover:underline">09 555 0100</a> · Hamilton: <a href="tel:075550200" className="text-rust hover:underline">07 555 0200</a>
      </p>
    </div>
  );
}
