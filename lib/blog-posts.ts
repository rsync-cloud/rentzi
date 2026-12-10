export type BlogPost = {
  slug: string;
  category: string;
  readTime: string;
  publishedAt: string;
  title: string;
  excerpt: string;
  body: readonly string[];
};

export const BLOG_POSTS: readonly BlogPost[] = [
  {
    slug: "auckland-to-hamilton-drive-guide",
    category: "Road Trips",
    readTime: "4 min read",
    publishedAt: "10 Dec 2026",
    title: "Auckland to Hamilton on State Highway 1: stops, timing, and tips",
    excerpt:
      "How to time your departure out of Auckland, where to take a quick break along SH1, and what to check before arriving in Hamilton.",
    body: [
      "Driving between Auckland and Hamilton takes roughly 1.5 to 2 hours depending on traffic through South Auckland and Waikato. Leaving outside peak commuter windows keeps the drive smooth and predictable.",
      "Plan a quick coffee or stretch stop in Bombay, Mercer, or Huntly before pushing on into Hamilton. If you are heading further south or east toward Raglan or Cambridge, check fuel levels and weather conditions ahead of time.",
      "With Rentzi, you can pick up in Auckland and drop off in Hamilton—or vice versa—with clear NZD pricing and no surprise counter add-ons.",
    ],
  },
  {
    slug: "one-way-car-rentals-auckland-hamilton",
    category: "Booking Tips",
    readTime: "3 min read",
    publishedAt: "04 Dec 2026",
    title: "Why one-way rentals between Auckland and Hamilton save hours",
    excerpt:
      "Flying into one city and departing from another? See how picking up in one branch and returning at the other fits flexible North Island itineraries.",
    body: [
      "Retracing your route back to the original branch wastes time when your plans move point-to-point across Auckland and Hamilton.",
      "Selecting different pickup and drop-off locations in the search bar shows real-time availability for your exact dates and times so you can lock in a straightforward one-way plan.",
      "Every quote displays the full NZD total upfront, including applicable taxes and road user charges, so you know your exact cost before checkout.",
    ],
  },
  {
    slug: "nz-car-rental-pricing-ruc-and-insurance-explained",
    category: "Transparent Pricing",
    readTime: "5 min read",
    publishedAt: "27 Nov 2026",
    title: "Upfront NZD pricing, RUC, and excess options explained simply",
    excerpt:
      "A clear breakdown of how daily rates, Road User Charges, and excess protection work so there are no awkward surprises at the counter.",
    body: [
      "Hidden fees are one of the biggest frustrations in car rental. Upfront totals should reflect your actual rental window and applicable charges from the start.",
      "Check your pickup and return times carefully—rentals are calculated across your selected dates and times, and free cancellation windows apply according to the booking terms shown at checkout.",
      "Before you drive off, do a quick walk-around check, review your excess coverage options, and keep our Auckland or Hamilton branch contact handy if your plans shift.",
    ],
  },
] as const;
