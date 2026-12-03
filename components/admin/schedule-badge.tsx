"use client";

import { useEffect, useState } from "react";

export function ScheduleBadge({
  label = "Day's Schedule",
  active = false,
}: {
  label?: string;
  active?: boolean;
}) {
  const [counts, setCounts] = useState<{ pickups: number; returns: number; total: number }>({
    pickups: 0,
    returns: 0,
    total: 0,
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/admin/schedule/today-count", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          pickups?: number;
          returns?: number;
          total?: number;
        };
        if (!cancelled) {
          const pickups = Number(data.pickups ?? 0);
          const returns = Number(data.returns ?? 0);
          const total = Number(data.total ?? pickups + returns);
          setCounts({ pickups, returns, total });
        }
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

  const title =
    counts.total > 0
      ? `${counts.pickups} pickup${counts.pickups === 1 ? "" : "s"}, ${counts.returns} drop-off${counts.returns === 1 ? "" : "s"} today`
      : "No pickups or drop-offs scheduled today";

  return (
    <>
      <span className={!active && counts.total > 0 ? "font-semibold text-ink" : ""}>
        {label}
      </span>
      {counts.total > 0 && (
        <span
          title={title}
          className={`ml-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold ${
            active
              ? "bg-white text-rust"
              : "bg-rust text-white"
          }`}
        >
          {counts.total > 99 ? "99+" : counts.total}
        </span>
      )}
    </>
  );
}
