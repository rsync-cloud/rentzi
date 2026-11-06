import { getActiveOffers, type ActiveOffer } from "@/lib/discounts";

const KIND_LABEL: Record<ActiveOffer["kind"], string> = {
  EarlyBird: "Advance booking",
  LastMinute: "Short notice",
  Length: "Extended rental",
};

function description(offer: ActiveOffer): string {
  if (offer.kind === "EarlyBird") return `Book ${offer.threshold} in advance`;
  if (offer.kind === "LastMinute") return `Book ${offer.threshold}`;
  return `Rent ${offer.threshold} or longer`;
}

function savings(offer: ActiveOffer): string {
  if (offer.type === "Percent") return `${offer.value}% off`;
  return `$${(offer.value / 100).toFixed(2)} off`;
}

function KindIcon({ kind }: { kind: ActiveOffer["kind"] }) {
  if (kind === "EarlyBird") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 text-rust" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
      </svg>
    );
  }
  if (kind === "LastMinute") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 text-rust" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 text-rust" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
    </svg>
  );
}

export async function DiscountBanner({ context = "search" }: { context?: "search" | "home" }) {
  const offers = await getActiveOffers();
  if (offers.length === 0) return null;

  // Home: editorial cards
  if (context === "home") {
    return (
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="eyebrow text-rust">DISCOUNTS</p>
          <p className="text-[11px] text-stone">Best applicable applied at checkout</p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {offers.map((offer) => (
            <div key={offer.kind} className="rounded-sm border border-fog bg-white p-4">
              <div className="flex items-center gap-2">
                <KindIcon kind={offer.kind} />
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone">
                  {KIND_LABEL[offer.kind]}
                </p>
              </div>
              <p className="price-mono mt-2 text-xl text-ink">{savings(offer)}</p>
              <p className="mt-1 text-xs text-stone">{description(offer)}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Search: compact inline strip
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-sm border border-fog bg-white px-4 py-3 text-xs">
      <span className="font-medium text-ink">Discounts</span>
      {offers.map((offer) => (
        <span key={offer.kind} className="flex items-center gap-1.5">
          <span className="price-mono font-medium text-rust">{savings(offer)}</span>
          <span className="text-stone">{description(offer).toLowerCase()}</span>
        </span>
      ))}
    </div>
  );
}
