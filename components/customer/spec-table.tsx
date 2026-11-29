import type { Vehicle } from "@prisma/client";

export function SpecTable({ vehicle }: { vehicle: Vehicle }) {
  const rows: [string, string | number][] = [
    ["Registration", vehicle.rego],
    ["Model year", vehicle.year],
    ["Body style", vehicle.type],
    ["Exterior colour", vehicle.colour ?? "-"],
    ["Seating", `${vehicle.seats} seats`],
    ["Doors", `${vehicle.doors} doors`],
    ["Transmission", vehicle.transmission],
    ["Fuel type", vehicle.fuelType],
    ["Odometer", `${vehicle.odometer.toLocaleString()} km`],
    ["Pickup fuel", vehicle.fuelLevel],
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {rows.map(([k, v]) => (
        <div
          key={k}
          className="rounded-xl border border-fog bg-white px-4 py-3 shadow-2xs"
        >
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-stone">
            {k}
          </dt>
          <dd className="mt-1 text-sm font-semibold text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
