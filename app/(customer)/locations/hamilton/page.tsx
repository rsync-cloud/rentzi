export const metadata = { title: "Hamilton location" };

export default function HamiltonPage() {
  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">HAMILTON</p>
      <h1 className="mt-3 text-ink">Victoria Street, Central.</h1>
      <p className="mt-4 max-w-2xl text-stone">
        Our Hamilton desk is at 88 Victoria Street, in the heart of the central
        city. Complimentary drop-off to the Hamilton Transport Centre on request.
      </p>
      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="text-xl text-ink">Opening hours</h2>
          <ul className="mt-3 space-y-1 text-sm text-stone">
            <li>Monday to Friday: 07:00–20:00</li>
            <li>Saturday: 08:00–17:00</li>
            <li>Sunday: 09:00–16:00</li>
          </ul>
        </div>
        <div>
          <h2 className="text-xl text-ink">Contact</h2>
          <ul className="mt-3 space-y-1 text-sm text-stone">
            <li>Phone: 07 555 0200</li>
            <li>Email: hamilton@ferndrive.co.nz</li>
          </ul>
        </div>
      </div>
    </article>
  );
}
