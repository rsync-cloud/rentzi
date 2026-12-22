"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { allocateVehicle } from "@/app/(admin)/admin/(shell)/bookings/unallocated/actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

type VehicleOption = {
  id: string;
  rego: string;
  make: string;
  model: string;
  location: string;
  categoryName?: string;
  lastDropLabel?: string;
  nextPickupLabel?: string;
};

function SuggestedStarIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="#16A34A"
      stroke="#1D4ED8"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export function AllocateVehicleForm({
  bookingId,
  vehicles,
  suggestedIds,
  suggestedCount,
}: {
  bookingId: string;
  vehicles: VehicleOption[];
  suggestedIds: string[];
  suggestedCount?: number;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const suggestedSet = useMemo(() => new Set(suggestedIds), [suggestedIds]);
  const vehicleById = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles],
  );

  const dropdownOptions: DropdownOption[] = useMemo(() => {
    const suggested = vehicles.filter((v) => suggestedSet.has(v.id));
    const others = vehicles.filter((v) => !suggestedSet.has(v.id));

    const buildMeta = (v: VehicleOption) =>
      `Last drop off: ${v.lastDropLabel ?? "—"} · Next pick up: ${v.nextPickupLabel ?? "—"}`;

    return [
      { value: "", label: "Select any available vehicle…" },
      ...suggested.map((v) => ({
        value: v.id,
        label: `${v.rego} · ${v.make} ${v.model} (${v.location})`,
        meta: buildMeta(v),
        starred: true,
      })),
      ...others.map((v) => ({
        value: v.id,
        label: `${v.rego} · ${v.make} ${v.model}${v.categoryName ? ` [${v.categoryName}]` : ""} (${v.location})`,
        meta: buildMeta(v),
      })),
    ];
  }, [vehicles, suggestedSet]);

  const selectedVehicle = selected ? vehicleById.get(selected) : undefined;
  const isSelectedSuggested = selected ? suggestedSet.has(selected) : false;
  const isSelectedCrossCategory = selected ? !isSelectedSuggested : false;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await allocateVehicle(bookingId, selected);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (res.crossCategory) {
        setNotice("Allocated vehicle from another category (logged in audit trail).");
      }
      router.refresh();
    });
  }

  const count = suggestedCount ?? suggestedIds.length;

  return (
    <form onSubmit={submit} className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[240px] flex-1 overflow-visible [&>div>button]:!h-10 [&>div>button]:!min-h-10 [&>div>button]:!py-0 [&>div>button]:!leading-none">
          <CustomDropdown
            ariaLabel="Select vehicle to allocate"
            value={selected}
            onChange={(val) => {
              setSelected(val);
              setError(null);
              setNotice(null);
            }}
            options={dropdownOptions}
          />
        </div>
        <button
          type="submit"
          disabled={pending || !selected}
          className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-rust px-4 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {pending ? "Saving…" : "Allocate"}
        </button>
        {count > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-900">
            <SuggestedStarIcon className="h-3 w-3" />
            {count} suggested
          </span>
        )}
        {isSelectedSuggested && (
          <span className="inline-flex items-center gap-1 rounded-full border border-blue-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-950">
            <SuggestedStarIcon className="h-3 w-3" />
            Suggested match
          </span>
        )}
        {isSelectedCrossCategory && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-950">
            Different category (upgrade / swap)
          </span>
        )}
      </div>

      {selectedVehicle && (
        <p className="text-[11px] text-stone">
          Last drop off at{" "}
          <span className="font-medium text-ink">
            {selectedVehicle.lastDropLabel ?? "—"}
          </span>
          , Next pick up at{" "}
          <span className="font-medium text-ink">
            {selectedVehicle.nextPickupLabel ?? "—"}
          </span>
        </p>
      )}

      {notice && (
        <p className="text-xs font-medium text-emerald-800">{notice}</p>
      )}
      {error && (
        <p className="text-xs font-medium text-rose-800">{error}</p>
      )}
    </form>
  );
}
