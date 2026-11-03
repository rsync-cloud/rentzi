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
      className="group flex flex-col overflow-hidden rounded-sm border border-fog bg-white transition-[border-color,transform,box-shadow] duration-200 ease-[cubic-bezier(.2,.7,.2,1)] hover:border-stone/50 hover:shadow-md motion-safe:hover:-translate-y-0.5 dark:border-fog/60 dark:hover:border-stone/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bone"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-fog/40">
        {hero ? (
          <Image
            src={hero}
            alt={`${vehicle.make} ${vehicle.model}`}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-300 ease-[cubic-bezier(.2,.7,.2,1)] motion-safe:group-hover:scale-[1.03]"
          />
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="eyebrow">{vehicle.category.name}</p>
        <h3 className="mt-1 text-lg text-ink">
          {vehicle.make} {vehicle.model}
        </h3>
        <p className="mt-1 text-xs text-stone">
          {vehicle.seats} seats - {vehicle.transmission} - {vehicle.fuelType}
        </p>
        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            <p className="price-mono text-ink transition-colors duration-200 group-hover:text-rust">
              {formatNZD(vehicle.dailyRate)}
            </p>
            <p className="text-[11px] text-stone">per day</p>
          </div>
          <span className="text-xs font-medium text-rust group-hover:underline">
            View &rarr;
          </span>
        </div>
      </div>
    </Link>
  );
}
