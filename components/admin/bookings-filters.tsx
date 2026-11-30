"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export function BookingsFilters({
  locations,
}: {
  locations: { id: string; name: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [q, setQ] = useState(params.get("q") ?? "");

  useEffect(() => {
    const id = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (q.trim()) next.set("q", q.trim());
      else next.delete("q");
      next.delete("page");
      router.replace(`/admin/bookings?${next.toString()}`);
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    router.replace(`/admin/bookings?${next.toString()}`);
  }

  return (
    <div className="grid gap-3 rounded-sm border border-fog bg-white p-4 sm:grid-cols-[1fr_auto_auto_auto]">
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search reference, customer, email, rego"
        className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
      />
      <select
        value={params.get("status") ?? ""}
        onChange={(e) => setParam("status", e.target.value)}
        className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
      >
        <option value="">All statuses</option>
        <option value="Draft">Draft</option>
        <option value="Reserved">Reserved</option>
        <option value="Confirmed">Confirmed</option>
        <option value="Hired">Hired</option>
        <option value="Overdue">Overdue</option>
        <option value="Returned">Returned</option>
        <option value="Closed">Closed</option>
        <option value="Cancelled">Cancelled</option>
      </select>
      <select
        value={params.get("location") ?? ""}
        onChange={(e) => setParam("location", e.target.value)}
        className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
      >
        <option value="">All locations</option>
        {locations.map((l) => (
          <option key={l.id} value={l.name}>{l.name}</option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => router.replace("/admin/bookings")}
        className="rounded-sm border border-fog px-3 py-2 text-xs text-stone hover:border-stone hover:text-ink"
      >
        Reset
      </button>
    </div>
  );
}
