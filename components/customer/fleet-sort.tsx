"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function FleetSort({ currentSort }: { currentSort: string }) {
  const router = useRouter();
  const params = useSearchParams();

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = new URLSearchParams(params.toString());
    if (e.target.value) next.set("sort", e.target.value);
    else next.delete("sort");
    router.replace(`/fleet?${next.toString()}`, { scroll: false });
  }

  return (
    <select
      value={currentSort}
      onChange={onChange}
      className="rounded-sm border border-fog bg-bone px-3 py-2 text-xs text-ink"
      aria-label="Sort vehicles"
    >
      <option value="price-asc">Price: low to high</option>
      <option value="price-desc">Price: high to low</option>
      <option value="newest">Newest first</option>
    </select>
  );
}
