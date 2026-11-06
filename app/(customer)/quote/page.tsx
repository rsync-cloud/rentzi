import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";
import { getLengthDiscountTiers } from "@/lib/discounts";
import { QuoteForm } from "@/components/customer/quote-form";

export const metadata = { title: "Get a quote" };

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; sent?: string }>;
}) {
  const sp = await searchParams;

  // Success state — show confirmation instead of form
  if (sp.sent === "1" && sp.ref) {
    const quote = await prisma.quote.findUnique({ where: { reference: sp.ref } });
    if (quote) {
      const pdfUrl = `/api/quotes/${quote.id}/pdf?token=${quote.accessToken}`;
      return (
        <div className="mx-auto max-w-2xl px-4 py-16 md:px-6 md:py-24">
          <p className="eyebrow text-bush">QUOTE SENT</p>
          <h1 className="mt-2 font-display text-3xl text-ink md:text-4xl">
            Check your inbox.
          </h1>
          <p className="mt-4 text-stone">
            We&apos;ve emailed your quote to{" "}
            <strong className="text-ink">{quote.email}</strong>. Reference:{" "}
            <strong className="price-mono text-ink">{quote.reference}</strong>.
          </p>

          <dl className="mt-8 grid gap-3 rounded-sm border border-fog bg-white p-6 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-stone">Category</dt>
              <dd className="text-ink capitalize">{quote.categorySlug}</dd>
            </div>
            <div>
              <dt className="text-stone">Duration</dt>
              <dd className="text-ink">{quote.days} day{quote.days === 1 ? "" : "s"}</dd>
            </div>
            <div>
              <dt className="text-stone">Total</dt>
              <dd className="price-mono text-ink">{formatNZD(quote.totalAmount)}</dd>
            </div>
            <div>
              <dt className="text-stone">Valid until</dt>
              <dd className="text-ink">{fmtNZ(quote.expiresAt)}</dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={pdfUrl}
              className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
            >
              Download PDF
            </a>
            <Link
              href="/quote"
              className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
            >
              Request another quote
            </Link>
            <Link
              href="/search"
              className="rounded-sm border border-fog px-5 py-2.5 text-sm font-medium text-stone hover:border-stone hover:text-ink"
            >
              Book a vehicle
            </Link>
          </div>

          <p className="mt-6 text-xs text-stone">
            Tip: the email may take a minute. Check spam if you don&apos;t see it.
          </p>
        </div>
      );
    }
  }

  const [categories, lengthTiers] = await Promise.all([
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
    getLengthDiscountTiers(),
  ]);

  const categoryOptions = categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    defaultDailyRate: c.defaultDailyRate,
  }));

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <div className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-5 md:col-start-2">
          <p className="eyebrow">INSTANT QUOTE</p>
          <h1 className="mt-3 text-ink">Get an estimate in seconds.</h1>
          <p className="mt-4 text-lg text-stone">
            Pick a category and dates - we'll email you a branded quote PDF,
            valid for 7 days. No payment, no commitment.
          </p>

          <ul className="mt-8 space-y-2 text-sm text-stone">
            <li>· Estimate based on the category's base rate</li>
            <li>· Includes GST and any applicable discount</li>
            <li>· PDF quote emailed instantly</li>
            <li>· Book anytime before the quote expires</li>
          </ul>

          <p className="mt-8 text-xs text-stone">
            Looking for a specific vehicle in our fixed fleet?{" "}
            <Link href="/fleet" className="text-rust hover:underline">Browse the fleet</Link>.
          </p>
        </div>

        <div className="md:col-span-5">
          <div className="rounded-sm border border-fog bg-white p-6">
            <QuoteForm categories={categoryOptions} lengthTiers={lengthTiers} />
          </div>
        </div>
      </div>
    </div>
  );
}
