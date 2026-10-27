import { getActiveOffers, type ActiveOffer } from "@/lib/discounts";

function description(offer: ActiveOffer): string {
  if (offer.kind === "EarlyBird") {
    return `Book ${offer.threshold} in advance`;
  }
  if (offer.kind === "LastMinute") {
    return `Book ${offer.threshold}`;
  }
  return `Rent ${offer.threshold} or longer`;
}

function savings(offer: ActiveOffer): string {
  if (offer.type === "Percent") return `${offer.value}% off`;
  return `$${(offer.value / 100).toFixed(2)} off`;
}

export async function DiscountBanner({ context = "search" }: { context?: "search" | "home" }) {
  const offers = await getActiveOffers();
  if (offers.length === 0) return null;

  return (
    <div className="rounded-sm border border-fog bg-white">
      <div className="border-b border-fog px-4 py-2">
        <p className="eyebrow text-rust">WAYS TO SAVE</p>
      </div>
      <ul className="divide-y divide-fog/60">
        {offers.map((offer) => (
          <li key={offer.kind} className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm">
            <span className="text-ink">{description(offer)}</span>
            <span className="price-mono font-medium text-rust shrink-0">
              {savings(offer)}
            </span>
          </li>
        ))}
      </ul>
      <p className="px-4 py-2 text-[11px] text-stone border-t border-fog/60">
        The best applicable discount is applied automatically.
      </p>
    </div>
  );
}
