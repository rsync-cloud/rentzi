"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { allocateVehicle } from "@/app/(admin)/admin/(shell)/bookings/unallocated/actions";

type VehicleOption = { id: string; rego: string; make: string; model: string; location: string };

export function AllocateVehicleForm({
  bookingId,
  vehicles,
  suggestedIds,
}: {
  bookingId: string;
  vehicles: VehicleOption[];
  suggestedIds: string[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const suggested = vehicles.filter((v) => suggestedIds.includes(v.id));
  const others = vehicles.filter((v) => !suggestedIds.includes(v.id));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      const res = await allocateVehicle(bookingId, selected);
      if (!res.ok) { setError(res.error); return; }
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <select
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        className="rounded-sm border border-fog bg-bone px-2 py-1 text-xs"
      >
        <option value="">Select vehicle...</option>
        {suggested.length > 0 && (
          <optgroup label="Suggested (category + available)">
            {suggested.map((v) => <option key={v.id} value={v.id}>{v.rego} - {v.make} {v.model} ({v.location})</option>)}
          </optgroup>
        )}
        {others.length > 0 && (
          <optgroup label="Other vehicles">
            {others.map((v) => <option key={v.id} value={v.id}>{v.rego} - {v.make} {v.model} ({v.location})</option>)}
          </optgroup>
        )}
      </select>
      <button
        type="submit"
        disabled={pending || !selected}
        className="rounded-sm bg-rust px-3 py-1 text-xs font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "..." : "Allocate"}
      </button>
      {error && <span className="text-[10px] text-error">{error}</span>}
    </form>
  );
}
