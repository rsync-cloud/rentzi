export const metadata = { title: "FAQ" };

const faqs = [
  ["How old do I need to be?", "You must be at least 18 years old and hold a full, current driver licence from New Zealand or an accepted overseas country."],
  ["Can I pick up in Auckland and return in Hamilton?", "Yes. One-way rentals between Auckland and Hamilton carry a flat $75 fee."],
  ["What is your cancellation policy?", "Free cancellation is available up to a set window before pickup, with partial refunds for later cancellations. See our cancellation policy page for current terms."],
  ["Do you require a bond?", "A bond is required at pickup. The amount depends on your insurance tier - zero bond if you choose Simply Better."],
  ["Can I add an additional driver?", "Yes, for $10 per day. The second driver must be present at pickup with their licence."],
  ["Do you allow travel on the Cook Strait ferry?", "Yes, but please tell us when booking so we can add the necessary documentation to the rental agreement."],
  ["What happens if I return late?", "Call or email before your return time. Late returns beyond 59 minutes are charged at the daily rate. Unexcused non-returns are reported."],
  ["Do you offer airport pickup?", "We don't operate at the airport itself. Our Auckland desk at Stanley Street is 20 minutes from Auckland Airport, and our free shuttle will meet you at Britomart."],
  ["Is there a maximum rental period?", "Bookings can run for up to 365 days. Long-term hires (28+ days) receive 25% off our standard daily rate."],
  ["Do you accept Afterpay or Zip?", "Yes, via Stripe - available at checkout on bookings over $100."],
];

export default function FaqPage() {
  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">FAQ</p>
      <h1 className="mt-3 text-ink">Questions and answers.</h1>
      <dl className="mt-10 max-w-3xl space-y-6">
        {faqs.map(([q, a]) => (
          <div key={q} className="border-t border-fog pt-4">
            <dt className="text-base font-medium text-ink">{q}</dt>
            <dd className="mt-2 text-sm leading-relaxed text-stone">{a}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
