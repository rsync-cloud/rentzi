import Link from "next/link";
import { getCancellationPolicy, getBusinessInfo, cancellationTierDisplay } from "@/lib/settings";

export const metadata = { title: "Cancellation policy" };

export default async function CancellationPage() {
  const [policy, business] = await Promise.all([
    getCancellationPolicy(),
    getBusinessInfo(),
  ]);

  return (
    <article className="mx-auto max-w-[900px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">CANCELLATION</p>
      <h1 className="mt-3 text-ink">Cancellation policy.</h1>
      <p className="mt-2 text-sm text-stone">
        Applies to all bookings unless a different tier is agreed in writing.
      </p>

      <div className="mt-10 overflow-hidden rounded-sm border border-fog">
        <table className="w-full text-left text-sm">
          <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
            <tr>
              <th className="p-4">When you cancel</th>
              <th className="p-4">What you get back</th>
            </tr>
          </thead>
          <tbody className="text-stone">
            {[...policy.tiers]
              .sort((a, b) => b.minHoursBefore - a.minHoursBefore)
              .map((tier, idx, arr) => (
                <tr key={idx} className="border-t border-fog">
                  <td className="p-4">{cancellationTierDisplay(tier, arr[idx - 1])}</td>
                  <td className="p-4 text-ink">
                    {tier.refundPercent === 0
                      ? "No refund"
                      : `${tier.refundPercent}% refund`}
                  </td>
                </tr>
              ))}
            <tr className="border-t border-fog">
              <td className="p-4">No-show at pickup</td>
              <td className="p-4 text-ink">No refund</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-8 text-sm text-stone">
        Refunds are processed to the original payment method within 5-10 business
        days. If you cancel due to an emergency or a change in COVID-19
        restrictions, contact us - we will work with you.
      </p>

      {(business.phone || business.email) && (
        <p className="mt-4 text-sm text-stone">
          Reach us at{" "}
          {business.phone && (
            <a
              href={`tel:${business.phone.replace(/\s/g, "")}`}
              className="text-rust hover:underline"
            >
              {business.phone}
            </a>
          )}
          {business.phone && business.email && " or "}
          {business.email && (
            <a href={`mailto:${business.email}`} className="text-rust hover:underline">
              {business.email}
            </a>
          )}
          , or via our{" "}
          <Link href="/contact" className="text-rust hover:underline">
            contact form
          </Link>
          .
        </p>
      )}
    </article>
  );
}
