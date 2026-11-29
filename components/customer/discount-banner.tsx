import { getActiveOffers } from "@/lib/discounts";
import { HomeOffersStrip } from "@/components/customer/home-offers-strip";

export async function DiscountBanner({ context = "search" }: { context?: "search" | "home" }) {
  const offers = await getActiveOffers();
  if (offers.length === 0) return null;

  if (context === "home") {
    return <HomeOffersStrip offers={offers} />;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-fog bg-white px-4 py-3 text-xs">
      <span className="font-semibold text-ink">Discounts</span>
      {offers.map((offer) => {
        const label =
          offer.type === "Percent"
            ? `${offer.value}% off`
            : `$${(offer.value / 100).toFixed(2)} off`;
        const desc =
          offer.kind === "EarlyBird"
            ? `book ${offer.threshold} in advance`
            : offer.kind === "LastMinute"
              ? `book ${offer.threshold}`
              : `rent ${offer.threshold} or longer`;
        return (
          <span key={offer.kind} className="flex items-center gap-1.5">
            <span className="price-mono font-semibold text-rust">{label}</span>
            <span className="text-stone">{desc}</span>
          </span>
        );
      })}
    </div>
  );
}
