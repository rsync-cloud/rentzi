import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLengthDiscountTiers } from "@/lib/discounts";
import { QuoteForm } from "@/components/customer/quote-form";

export const metadata = { title: "Get a quote" };

export default async function QuotePage() {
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
