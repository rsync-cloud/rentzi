export const metadata = { title: "Cancellation policy" };

export default function CancellationPage() {
  return (
    <article className="mx-auto max-w-[900px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">CANCELLATION</p>
      <h1 className="mt-3 text-ink">Cancellation policy.</h1>
      <p className="mt-2 text-sm text-stone">Applies to all bookings unless a different tier is agreed in writing.</p>

      <div className="mt-10 overflow-hidden rounded-sm border border-fog">
        <table className="w-full text-left text-sm">
          <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
            <tr>
              <th className="p-4">When you cancel</th>
              <th className="p-4">What you get back</th>
            </tr>
          </thead>
          <tbody className="text-stone">
            <tr className="border-t border-fog">
              <td className="p-4">48 hours or more before pickup</td>
              <td className="p-4 text-ink">100% refund</td>
            </tr>
            <tr className="border-t border-fog">
              <td className="p-4">24 to 48 hours before pickup</td>
              <td className="p-4 text-ink">50% refund</td>
            </tr>
            <tr className="border-t border-fog">
              <td className="p-4">Under 24 hours before pickup</td>
              <td className="p-4 text-ink">No refund</td>
            </tr>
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
    </article>
  );
}
