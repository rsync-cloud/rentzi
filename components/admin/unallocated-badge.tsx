"use client";

import { useEffect, useState } from "react";

export function UnallocatedBadge({
  label = "Unallocated",
  active = false,
}: {
  label?: string;
  active?: boolean;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/admin/bookings/unallocated-count", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { count?: number };
        if (!cancelled) setCount(Number(data.count ?? 0));
      } catch {
        // silent - transient network errors
      }
    }

    load();
    const id = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <>
      <span>
        {label}
      </span>
      {count > 0 && (
        <span
          className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
            active
              ? "bg-[#0B3048] text-[#B9F12F]"
              : "bg-white/15 text-white"
          }`}
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </>
  );
}
