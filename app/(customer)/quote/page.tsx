export const dynamic = "force-dynamic";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";
import { getLengthDiscountTiers } from "@/lib/discounts";
import { getBusinessHours, getOutOfHoursFeeCents } from "@/lib/business-hours";
import { QuoteForm } from "@/components/customer/quote-form";

export const metadata = { title: "Get a quote" };

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; sent?: string }>;
}) {
  const sp = await searchParams;

  if (sp.sent === "1" && sp.ref) {
    const quote = await prisma.quote.findUnique({ where: { reference: sp.ref } });
    if (quote) {
      const pdfUrl = `/api/quotes/${quote.id}/pdf?token=${quote.accessToken}`;
      return (
        <div className="mx-auto max-w-2xl px-4 py-14 md:px-6 md:py-20">
          <div className="rounded-2xl border border-fog bg-white p-7 shadow-md">
            <p className="eyebrow text-bush">QUOTE SENT</p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-ink md:text-4xl">
              Check your inbox.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-stone">
              We emailed your quote to{" "}
              <strong className="text-ink">{quote.email}</strong>. Reference:{" "}
              <strong className="price-mono text-ink">{quote.reference}</strong>.
            </p>

            <dl className="mt-6 grid gap-4 rounded-xl border border-fog bg-bone/60 p-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-stone">Category</dt>
                <dd className="mt-0.5 font-semibold capitalize text-ink">
                  {quote.categorySlug}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone">Duration</dt>
                <dd className="price-mono mt-0.5 font-semibold text-ink">
                  {quote.days} {quote.days === 1 ? "day" : "days"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone">Estimated total</dt>
                <dd className="price-mono mt-0.5 text-base font-semibold text-rust">
                  {formatNZD(quote.totalAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone">Valid until</dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {fmtNZ(quote.expiresAt)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={pdfUrl}
                className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white hover:bg-rust-dark"
              >
                Download PDF
              </a>
              <Link
                href="/quote"
                className="rounded-xl border border-ink bg-white px-5 py-2.5 text-sm font-semibold text-ink hover:bg-ink hover:text-bone"
              >
                Request another quote
              </Link>
              <Link
                href="/search"
                className="rounded-xl border border-fog bg-bone px-5 py-2.5 text-sm font-semibold text-stone hover:border-stone hover:text-ink"
              >
                Book a vehicle
              </Link>
            </div>

            <p className="mt-5 text-xs text-stone">
              Tip: delivery can take up to a minute - check your spam folder if needed.
            </p>
          </div>
        </div>
      );
    }
  }

  const [categories, lengthTiers, businessHours, outOfHoursFeeCents] = await Promise.all([
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
    getLengthDiscountTiers(),
    getBusinessHours(),
    getOutOfHoursFeeCents(),
  ]);

  const categoryOptions = categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    defaultDailyRate: c.defaultDailyRate,
  }));

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          <p className="eyebrow">INSTANT QUOTE</p>
          <h1 className="mt-3 text-ink">Get an estimate in seconds.</h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-stone sm:text-lg">
            Pick a vehicle category and travel dates - we will send a PDF quote
            valid for 7 days with zero commitment.
          </p>

          <ul className="mt-7 grid gap-2.5 text-xs font-medium text-ink sm:grid-cols-2">
            <li className="flex items-center gap-2 rounded-xl border border-fog bg-white px-3.5 py-2.5 shadow-2xs">
              <span className="text-bush" aria-hidden="true">✓</span>
              <span>Based on category daily rate</span>
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-fog bg-white px-3.5 py-2.5 shadow-2xs">
              <span className="text-bush" aria-hidden="true">✓</span>
              <span>GST &amp; multi-day discounts included</span>
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-fog bg-white px-3.5 py-2.5 shadow-2xs">
              <span className="text-bush" aria-hidden="true">✓</span>
              <span>Instant PDF summary to your email</span>
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-fog bg-white px-3.5 py-2.5 shadow-2xs">
              <span className="text-bush" aria-hidden="true">✓</span>
              <span>Book anytime within 7 days</span>
            </li>
          </ul>

          <p className="mt-7 text-xs text-stone">
            Want to see live available cars?{" "}
            <Link href="/fleet" className="font-semibold text-rust hover:underline">
              Browse the fleet &rarr;
            </Link>
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-fog bg-white p-6 shadow-md sm:p-7">
            <QuoteForm categories={categoryOptions} lengthTiers={lengthTiers} businessHours={businessHours} outOfHoursFeeCents={outOfHoursFeeCents} />
          </div>
        </div>
      </div>
    </div>
  );
}
