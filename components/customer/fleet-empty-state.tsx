import Link from "next/link";
import { QuickLeadForm } from "./quick-lead-form";

export function FleetEmptyState({
  categoryName,
  categorySlug,
  locationName,
  transmission,
  seats,
}: {
  categoryName?: string;
  categorySlug?: string;
  locationName?: string;
  transmission?: string;
  seats?: string;
}) {
  return (
    <div className="rounded-sm border border-fog bg-white p-6 md:p-10">
      <p className="eyebrow">NOTHING MATCHED</p>
      <h2 className="mt-3 max-w-2xl font-display text-2xl font-semibold leading-tight tracking-tight text-ink md:text-3xl">
        No{" "}
        {transmission && (
          <>
            <em className="italic">{transmission}</em>{" "}
          </>
        )}
        {categoryName ? (
          <>
            <em className="italic">{categoryName}</em> vehicles
          </>
        ) : (
          "vehicles"
        )}
        {locationName && (
          <>
            {" "}in <em className="italic">{locationName}</em>
          </>
        )}
        {seats && <> with {seats}+ seats</>}{" "}
        right now.
      </h2>

      <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone">
        Our fleet moves quickly - a vehicle may be available for your dates even
        if it isn&rsquo;t listed here. Leave your number and we&rsquo;ll call you
        back within one business hour with the closest match, or an alternative
        from our sourcing partners.
      </p>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <QuickLeadForm
          context={{
            categoryName,
            categorySlug,
            locationName,
            transmission,
            seats,
          }}
        />

        <aside className="md:border-l md:border-fog md:pl-8">
          <p className="eyebrow">OR GET IN TOUCH DIRECTLY</p>
          <ul className="mt-3 space-y-3 text-sm">
            <li>
              <span className="text-stone">Call Auckland: </span>
              <a href="tel:095550100" className="font-medium text-ink hover:text-rust">
                09 555 0100
              </a>
            </li>
            <li>
              <span className="text-stone">Call Hamilton: </span>
              <a href="tel:075550200" className="font-medium text-ink hover:text-rust">
                07 555 0200
              </a>
            </li>
            <li>
              <span className="text-stone">Email: </span>
              <a href="mailto:hello@ferndrive.co.nz" className="font-medium text-ink hover:text-rust">
                hello@ferndrive.co.nz
              </a>
            </li>
            <li className="pt-2">
              <Link href="/fleet" className="text-sm font-medium text-rust hover:underline">
                Browse all vehicles →
              </Link>
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
