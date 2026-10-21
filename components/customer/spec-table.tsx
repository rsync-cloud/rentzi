import type { Vehicle } from "@prisma/client";

export function SpecTable({ vehicle }: { vehicle: Vehicle }) {
  const rows: [string, string | number][] = [
    ["Rego", vehicle.rego],
    ["Year", vehicle.year],
    ["Type", vehicle.type],
    ["Colour", vehicle.colour ?? "—"],
    ["Seats", vehicle.seats],
    ["Doors", vehicle.doors],
    ["Transmission", vehicle.transmission],
    ["Fuel", vehicle.fuelType],
    ["Odometer", `${vehicle.odometer.toLocaleString()} km`],
    ["Fuel level", vehicle.fuelLevel],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between border-b border-fog/60 pb-2">
          <dt className="text-stone">{k}</dt>
          <dd className="font-medium text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
