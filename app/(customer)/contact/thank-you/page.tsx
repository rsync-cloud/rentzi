import Link from "next/link";

export const metadata = { title: "Message received" };

const LOCATIONS = [
  {
    name: "Auckland",
    address: "12 Stanley Street, Parnell",
    phone: "09 555 0100",
    phoneHref: "tel:+6495550100",
    mapHref: "/locations/auckland",
  },
  {
    name: "Hamilton",
    address: "88 Victoria Street, Central",
    phone: "07 555 0200",
    phoneHref: "tel:+6475550200",
    mapHref: "/locations/hamilton",
  },
];

export default function ContactThankYouPage() {
  return (
    <article className="mx-auto max-w-2xl px-4 py-16 md:px-6 md:py-24">
      <p className="eyebrow text-success">MESSAGE RECEIVED</p>
      <h1 className="mt-3 text-ink">Thanks. We&apos;ll be in touch.</h1>
      <p className="mt-4 max-w-xl text-stone">
        We&apos;ve received your message and will reply within one business hour
        during opening times. For anything urgent, call us or drop by.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {LOCATIONS.map((loc) => (
          <div
            key={loc.name}
            className="flex flex-col rounded-sm border border-fog bg-white p-5"
          >
            <p className="eyebrow">{loc.name}</p>
            <p className="mt-2 text-sm text-stone">{loc.address}</p>
            <a
              href={loc.phoneHref}
              className="mt-2 inline-block price-mono text-sm font-medium text-ink transition-colors hover:text-rust"
            >
              {loc.phone}
            </a>
            <Link
              href={loc.mapHref}
              className="mt-3 inline-block text-xs font-medium text-rust hover:underline"
            >
              View on map &rarr;
            </Link>
          </div>
        ))}
      </div>

      <Link
        href="/"
        className="mt-8 inline-block rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
      >
        Back to home
      </Link>
    </article>
  );
}
