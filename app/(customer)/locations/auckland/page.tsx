const ADDRESS = "12 Stanley Street, Parnell, Auckland 1010";
const MAP_QUERY = encodeURIComponent(ADDRESS);
const DIRECTIONS = `https://www.google.com/maps/dir/?api=1&destination=${MAP_QUERY}`;

export const metadata = { title: "Auckland location" };

export default function AucklandPage() {
  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">AUCKLAND</p>
      <h1 className="mt-3 text-ink">Stanley Street, Parnell.</h1>
      <p className="mt-4 max-w-2xl text-stone">
        Our Auckland desk is at 12 Stanley Street, Parnell - a ten-minute walk
        from Britomart and a short shuttle from the CBD. Free shuttle to Britomart
        and Auckland CBD within 15 minutes of your booking time.
      </p>

      <div className="mt-10 overflow-hidden rounded-sm border border-fog">
        <iframe
          title="FernDrive Auckland location map"
          src={`https://maps.google.com/maps?q=${MAP_QUERY}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
          width="100%"
          height="420"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          style={{ border: 0, display: "block" }}
        />
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href={DIRECTIONS}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
        >
          Get directions ↗
        </a>
        <a
          href="tel:095550100"
          className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
        >
          Call 09 555 0100
        </a>
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="text-xl text-ink">Opening hours</h2>
          <ul className="mt-3 space-y-1 text-sm text-stone">
            <li>Monday to Friday: 07:00-21:00</li>
            <li>Saturday: 08:00-18:00</li>
            <li>Sunday: 09:00-17:00</li>
          </ul>
        </div>
        <div>
          <h2 className="text-xl text-ink">Contact</h2>
          <ul className="mt-3 space-y-1 text-sm text-stone">
            <li>Phone: 09 555 0100</li>
            <li>Email: auckland@ferndrive.co.nz</li>
            <li>Address: {ADDRESS}</li>
          </ul>
        </div>
      </div>
    </article>
  );
}
