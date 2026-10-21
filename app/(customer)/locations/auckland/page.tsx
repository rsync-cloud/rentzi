export const metadata = { title: "Auckland location" };

export default function AucklandPage() {
  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">AUCKLAND</p>
      <h1 className="mt-3 text-ink">Stanley Street, Parnell.</h1>
      <p className="mt-4 max-w-2xl text-stone">
        Our Auckland desk is at 12 Stanley Street, Parnell — a ten-minute walk
        from Britomart and a short shuttle from the CBD. Free shuttle to Britomart
        and Auckland CBD within 15 minutes of your booking time.
      </p>
      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="text-xl text-ink">Opening hours</h2>
          <ul className="mt-3 space-y-1 text-sm text-stone">
            <li>Monday to Friday: 07:00–21:00</li>
            <li>Saturday: 08:00–18:00</li>
            <li>Sunday: 09:00–17:00</li>
          </ul>
        </div>
        <div>
          <h2 className="text-xl text-ink">Contact</h2>
          <ul className="mt-3 space-y-1 text-sm text-stone">
            <li>Phone: 09 555 0100</li>
            <li>Email: auckland@ferndrive.co.nz</li>
          </ul>
        </div>
      </div>
    </article>
  );
}
