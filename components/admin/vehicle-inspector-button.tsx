"use client";

import Link from "next/link";
import { useState } from "react";

const BTN =
  "inline-flex !h-7 !min-h-7 items-center justify-center whitespace-nowrap !rounded-lg bg-[#0B3048] !px-3 !py-0 text-xs font-semibold leading-none text-white transition-colors hover:bg-[#0E5468] disabled:opacity-60";

export type VehicleInspectorData = {
  id: string;
  rego: string;
  make: string;
  model: string;
  year: number;
  categoryName: string;
  locationName: string;
  dailyRate: number;
  status?: string;
  transmission?: string;
  fuelType?: string;
  seats?: number;
  doors?: number;
  odometer?: number;
  wofExpiry?: string | null;
  regoExpiry?: string | null;
  colour?: string | null;
  vin?: string | null;
  fuelLevel?: string | null;
  serviceDueDate?: string | null;
  internalNotes?: string | null;
};

function fmtRate(cents: number): string {
  return `$${(cents / 100).toFixed(2)} / day`;
}

function fmtOdometer(km?: number): string {
  return `${(km ?? 0).toLocaleString("en-NZ")} km`;
}

function statusPillClass(status?: string): string {
  const s = (status ?? "Available").toLowerCase();
  if (s === "available") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (s === "rented" || s === "on hire") return "border-sky-200 bg-sky-50 text-sky-800";
  if (s === "maintenance" || s === "service") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-stone">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-[#0B3048]">{value}</dd>
    </div>
  );
}

export function VehicleInspectorButton({
  label = "View Vehicle",
  vehicle,
}: {
  label?: string;
  vehicle: VehicleInspectorData;
}) {
  const [open, setOpen] = useState(false);

  const seatsDoors = [
    vehicle.seats != null ? `${vehicle.seats} seats` : null,
    vehicle.doors != null ? `${vehicle.doors} doors` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={BTN}>
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
          onClick={() => setOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="border-b border-slate-200 bg-gradient-to-r from-[#0B3048] via-[#0C3C57] to-[#0E5468] px-5 py-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
                    VEHICLE INSPECTOR
                  </p>
                  <h2 className="mt-1 font-display text-xl font-extrabold leading-tight">
                    {vehicle.make} {vehicle.model}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono font-bold tracking-wide text-white">
                      {vehicle.rego}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusPillClass(
                        vehicle.status,
                      )}`}
                    >
                      {vehicle.status || "Available"}
                    </span>
                    <span className="font-mono font-bold text-[#B9F12F]">
                      {fmtRate(vehicle.dailyRate)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close vehicle inspector"
                  className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  Close
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/vehicles/${vehicle.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-7 items-center justify-center rounded-lg border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  Open full page
                </Link>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              <dl className="grid grid-cols-2 gap-2.5">
                <SpecRow label="Year" value={String(vehicle.year)} />
                <SpecRow label="Registration" value={vehicle.rego} />
                <SpecRow label="Category" value={vehicle.categoryName || "-"} />
                <SpecRow label="Home Location" value={vehicle.locationName || "-"} />
                <SpecRow label="Daily Rate" value={fmtRate(vehicle.dailyRate)} />
                <SpecRow label="Status" value={vehicle.status || "Available"} />
                <SpecRow label="Transmission" value={vehicle.transmission || "-"} />
                <SpecRow label="Fuel Type" value={vehicle.fuelType || "-"} />
                <SpecRow label="Seats / Doors" value={seatsDoors || "-"} />
                <SpecRow label="Odometer" value={fmtOdometer(vehicle.odometer)} />
                <SpecRow label="WOF Expiry" value={vehicle.wofExpiry || "-"} />
                <SpecRow label="Rego Expiry" value={vehicle.regoExpiry || "-"} />
                <SpecRow label="Colour" value={vehicle.colour || "-"} />
                {vehicle.fuelLevel && <SpecRow label="Fuel Level" value={vehicle.fuelLevel} />}
                {vehicle.vin && <SpecRow label="VIN" value={vehicle.vin} />}
                {vehicle.serviceDueDate && (
                  <SpecRow label="Service Due" value={vehicle.serviceDueDate} />
                )}
              </dl>

              {vehicle.internalNotes && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    Internal Notes
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-amber-950">
                    {vehicle.internalNotes}
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
