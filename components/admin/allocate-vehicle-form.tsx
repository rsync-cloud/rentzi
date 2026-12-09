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
};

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

  const dropdownOptions: DropdownOption[] = useMemo(() => {
    const suggested = vehicles.filter((v) => suggestedSet.has(v.id));
    const others = vehicles.filter((v) => !suggestedSet.has(v.id));

    return [
      { value: "", label: "Select any available vehicle…" },
      ...suggested.map((v) => ({
        value: v.id,
        label: `★ ${v.rego} · ${v.make} ${v.model} (${v.location})`,
      })),
      ...others.map((v) => ({
        value: v.id,
        label: `${v.rego} · ${v.make} ${v.model}${v.categoryName ? ` [${v.categoryName}]` : ""} (${v.location})`,
      })),
    ];
  }, [vehicles, suggestedSet]);

  const isSelectedCrossCategory = selected ? !suggestedSet.has(selected) : false;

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
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <div className="min-w-[240px] flex-1">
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
        className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : "Allocate"}
      </button>
      {count > 0 && (
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-900">
          {count} suggested
        </span>
      )}
      {isSelectedCrossCategory && (
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-950">
          Different category (upgrade / swap)
        </span>
      )}
      {notice && (
        <span className="w-full text-xs font-medium text-emerald-800">{notice}</span>
      )}
      {error && (
        <span className="w-full text-xs font-medium text-rose-800">{error}</span>
      )}
    </form>
  );
}
