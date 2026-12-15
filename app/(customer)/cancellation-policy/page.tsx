export const dynamic = "force-dynamic";
import Link from "next/link";
import {
  getCancellationPolicy,
  getBusinessInfo,
  cancellationTierDisplay,
} from "@/lib/settings";

export const metadata = { title: "Cancellation policy" };

export default async function CancellationPage() {
  const [policy, business] = await Promise.all([
    getCancellationPolicy(),
    getBusinessInfo(),
  ]);

  return (
    <article className="mx-auto max-w-[960px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-8">
        <p className="eyebrow">CANCELLATION</p>
        <h1 className="mt-2 text-ink">Cancellation policy.</h1>
        <p className="mt-2 text-sm text-stone">
          Applies to all bookings unless a different tier is agreed in writing.
        </p>
      </header>

      <div className="mt-8 overflow-hidden rounded-2xl border border-fog bg-white shadow-2xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-fog bg-bone/80 text-xs font-semibold uppercase tracking-wider text-stone">
            <tr>
              <th className="p-4">When you cancel</th>
              <th className="p-4">What you get back</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-fog text-stone">
            {[...policy.tiers]
              .sort((a, b) => b.minHoursBefore - a.minHoursBefore)
              .map((tier, idx, arr) => (
                <tr key={idx} className="transition-colors hover:bg-bone/30">
                  <td className="p-4 font-medium text-ink">
                    {cancellationTierDisplay(tier, arr[idx - 1])}
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-block rounded-full px-3 py-0.5 text-xs font-semibold ${
                        tier.refundPercent === 0
                          ? "bg-error/10 text-error"
                          : "bg-success/10 text-success"
                      }`}
                    >
                      {tier.refundPercent === 0
                        ? "No refund"
                        : `${tier.refundPercent}% refund`}
                    </span>
                  </td>
                </tr>
              ))}
            <tr className="transition-colors hover:bg-bone/30">
              <td className="p-4 font-medium text-ink">No-show at pickup</td>
              <td className="p-4">
                <span className="inline-block rounded-full bg-error/10 px-3 py-0.5 text-xs font-semibold text-error">
                  No refund
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-2xl border border-fog bg-white p-6 text-sm leading-relaxed text-stone shadow-2xs">
        <p>
          Refunds are processed to the original payment method within 5-10
          business days. If you cancel due to an emergency or a change in travel
          restrictions, contact us - we will work with you.
        </p>

        {(business.phone || business.email) && (
          <p className="mt-4">
            Reach us at{" "}
            {business.phone && (
              <a
                href={`tel:${business.phone.replace(/\s/g, "")}`}
                className="font-semibold text-rust hover:underline"
              >
                {business.phone}
              </a>
            )}
            {business.phone && business.email && " or "}
            {business.email && (
              <a
                href={`mailto:${business.email}`}
                className="font-semibold text-rust hover:underline"
              >
                {business.email}
              </a>
            )}
            , or via our{" "}
            <Link
              href="/contact"
              className="font-semibold text-rust hover:underline"
            >
              contact form
            </Link>
            .
          </p>
        )}
      </div>
    </article>
  );
}
