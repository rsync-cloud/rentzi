"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { allocateVehicle } from "@/app/(admin)/admin/(shell)/bookings/unallocated/actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

type VehicleOption = { id: string; rego: string; make: string; model: string; location: string };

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

  const dropdownOptions: DropdownOption[] = useMemo(() => {
    const suggestedSet = new Set(suggestedIds);
    const suggested = vehicles.filter((v) => suggestedSet.has(v.id));
    const others = vehicles.filter((v) => !suggestedSet.has(v.id));

    return [
      { value: "", label: "Select vehicle…" },
      ...suggested.map((v) => ({
        value: v.id,
        label: `★ ${v.rego} · ${v.make} ${v.model} (${v.location})`,
      })),
      ...others.map((v) => ({
        value: v.id,
        label: `${v.rego} · ${v.make} ${v.model} (${v.location})`,
      })),
    ];
  }, [vehicles, suggestedIds]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      const res = await allocateVehicle(bookingId, selected);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  const count = suggestedCount ?? suggestedIds.length;

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <div className="min-w-[230px] flex-1">
        <CustomDropdown
          ariaLabel="Select vehicle to allocate"
          value={selected}
          onChange={(val) => {
            setSelected(val);
            setError(null);
          }}
          options={dropdownOptions}
        />
      </div>
      <button
        type="submit"
        disabled={pending || !selected}
        className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : "Allocate"}
      </button>
      {count > 0 && (
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-900">
          {count} suggested
        </span>
      )}
      {error && (
        <span className="w-full text-xs font-medium text-rose-800">{error}</span>
      )}
    </form>
  );
}
