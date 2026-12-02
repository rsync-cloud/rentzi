import { getActiveOffers } from "@/lib/discounts";
import { HomeOffersStrip } from "@/components/customer/home-offers-strip";

export async function DiscountBanner({ context = "search" }: { context?: "search" | "home" }) {
  const offers = await getActiveOffers();
  if (offers.length === 0) return null;

  if (context === "home") {
    return <HomeOffersStrip offers={offers} />;
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-bush/20 bg-white px-4 py-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between md:px-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rust/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-rust">
          <span className="h-1.5 w-1.5 rounded-full bg-rust" aria-hidden="true" />
          Auto-applied deals
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {offers.map((offer) => {
          const label =
            offer.type === "Percent"
              ? `${offer.value}% OFF`
              : `$${(offer.value / 100).toFixed(0)} OFF`;
          const desc =
            offer.kind === "EarlyBird"
              ? `book ${offer.threshold} in advance`
              : offer.kind === "LastMinute"
                ? `book ${offer.threshold}`
                : `rent ${offer.threshold} or longer`;
          return (
            <div
              key={offer.kind}
              className="inline-flex items-center gap-2 rounded-xl border border-fog bg-bone/80 px-3 py-1.5 text-xs"
            >
              <span className="price-mono rounded-md bg-bush px-2 py-0.5 text-[11px] font-semibold text-bone">
                {label}
              </span>
              <span className="font-medium text-ink">{desc}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
