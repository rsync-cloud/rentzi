import Image from "next/image";
import Link from "next/link";
import type { Vehicle, VehicleCategory, Location } from "@prisma/client";
import { formatNZD } from "@/lib/format";

type V = Vehicle & { category: VehicleCategory; location: Location };

export function VehicleCard({ vehicle }: { vehicle: V }) {
  const hero = vehicle.photos[0];
  const href = `/fleet/${vehicle.category.slug}/${vehicle.slug}`;

  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-2xl border border-fog bg-white shadow-xs transition-all duration-300 ease-[cubic-bezier(.2,.7,.2,1)] hover:border-stone/50 hover:shadow-lg motion-safe:hover:-translate-y-1 dark:border-fog/70 dark:hover:border-stone/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bone"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-fog/40">
        {hero ? (
          <Image
            src={hero}
            alt={`${vehicle.make} ${vehicle.model}`}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 ease-[cubic-bezier(.2,.7,.2,1)] motion-safe:group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-stone">
            Photo coming soon
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 via-black/10 to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-bone/95 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-ink shadow-xs backdrop-blur-xs">
            {vehicle.category.name}
          </span>
        </div>
        {vehicle.location?.name && (
          <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-0.5 text-[11px] font-medium text-bone backdrop-blur-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-sage" aria-hidden="true" />
            {vehicle.location.name}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-xl text-ink transition-colors group-hover:text-rust">
            {vehicle.make} {vehicle.model}
          </h3>
          {vehicle.year && (
            <span className="price-mono rounded-md bg-bone px-2 py-0.5 text-xs text-stone">
              {vehicle.year}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-stone">
          <span className="rounded-md border border-fog/80 bg-bone/70 px-2 py-0.5">
            {vehicle.seats} seats
          </span>
          <span className="rounded-md border border-fog/80 bg-bone/70 px-2 py-0.5">
            {vehicle.transmission}
          </span>
          <span className="rounded-md border border-fog/80 bg-bone/70 px-2 py-0.5">
            {vehicle.fuelType}
          </span>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-fog/70 pt-4">
          <div>
            <p className="price-mono text-lg font-semibold text-ink transition-colors duration-200 group-hover:text-rust">
              {formatNZD(vehicle.category.defaultDailyRate)}
              <span className="ml-1 font-sans text-xs font-normal text-stone">/ day</span>
            </p>
            <p className="text-[11px] text-stone">GST included</p>
          </div>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-fog bg-bone text-xs font-semibold text-ink transition-all duration-200 group-hover:border-rust group-hover:bg-rust group-hover:text-white">
            &rarr;
          </span>
        </div>
      </div>
    </Link>
  );
}
