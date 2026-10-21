import Image from "next/image";
import Link from "next/link";
import type { Vehicle, VehicleCategory, Location } from "@prisma/client";
import { formatNZD, vehicleSlugOf } from "@/lib/format";

type V = Vehicle & { category: VehicleCategory; location: Location };

export function VehicleCard({ vehicle }: { vehicle: V }) {
  const slug = vehicleSlugOf(vehicle);
  const hero = vehicle.photos[0];
  const href = `/fleet/${vehicle.category.slug}/${slug}`;

  return (
    <Link href={href} className="group flex flex-col overflow-hidden rounded-sm border border-fog bg-white transition-colors hover:border-stone">
      <div className="relative aspect-[16/10] bg-fog/40">
        {hero ? (
          <Image src={hero} alt={`${vehicle.make} ${vehicle.model}`} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="eyebrow">{vehicle.category.name}</p>
        <h3 className="mt-1 text-lg text-ink">{vehicle.make} {vehicle.model}</h3>
        <p className="mt-1 text-xs text-stone">{vehicle.seats} seats · {vehicle.transmission} · {vehicle.fuelType}</p>
        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            <p className="price-mono text-ink">{formatNZD(vehicle.dailyRate)}</p>
            <p className="text-[11px] text-stone">per day</p>
          </div>
          <span className="text-xs font-medium text-rust group-hover:underline">View →</span>
        </div>
      </div>
    </Link>
  );
}
