export const dynamic = "force-dynamic";
import Link from "next/link";

export const metadata = { title: "FAQ" };

const faqs = [
  [
    "How old do I need to be?",
    "Drivers must meet our minimum age requirement and hold a valid full, restricted, or accepted overseas driver licence for the rental period.",
  ],
  [
    "Can I pick up in Auckland and return in Hamilton?",
    "Yes. Dropping off at the other branch is available on eligible vehicles for a $75.00 Different Return Location fee.",
  ],
  [
    "What is your cancellation policy?",
    "Free cancellation applies up to your booking window before pickup, with tiered terms closer to pickup. Full details are shown at checkout and on our cancellation policy page.",
  ],
  [
    "Do you require a bond?",
    "Bond requirements depend on the cover tier you select at booking - ranging from a standard refundable bond down to $0 on top cover.",
  ],
  [
    "Can I add an additional driver?",
    "Yes, for $10/day. Additional drivers must be added during booking and present a valid licence at pickup.",
  ],
  [
    "Do you allow Cook Strait ferry travel?",
    "Yes, with prior approval and agreement notes before departure so documentation is in place.",
  ],
  [
    "What happens if I return late?",
    "Let us know as early as possible if plans change. Late returns beyond the grace window may incur additional daily charges.",
  ],
  [
    "Do you offer airport pickup?",
    "We operate from dedicated branch locations in Auckland and Hamilton rather than an airport terminal desk. Check our location pages for exact addresses and directions.",
  ],
  [
    "Is there a maximum rental period?",
    "Bookings can be requested up to our active booking window, with multi-day and extended-rental discounts automatically reflected in pricing.",
  ],
  [
    "Do you accept Afterpay or card payments?",
    "Yes, card and eligible instalments via Stripe are supported at checkout depending on booking eligibility.",
  ],
];

export default function FaqPage() {
  return (
    <article className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">HELP CENTRE</p>
          <h1 className="mt-2 text-ink">Questions and answers.</h1>
        </div>
        <Link
          href="/contact"
          className="w-fit rounded-xl bg-bush px-4 py-2.5 text-xs font-semibold text-bone transition-colors hover:bg-bush/90"
        >
          Still have a question? Ask us &rarr;
        </Link>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {faqs.map(([q, a], idx) => (
          <section
            key={q}
            className="rounded-2xl border border-fog bg-white p-6 shadow-2xs transition-shadow hover:shadow-sm"
          >
            <span className="price-mono text-[11px] font-semibold text-rust">
              0{idx < 9 ? idx + 1 : idx + 1}
            </span>
            <h2 className="mt-1.5 text-base font-semibold text-ink">{q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone">{a}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
