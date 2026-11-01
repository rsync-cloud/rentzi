"use client";

import { useEffect, useState } from "react";

export function InquiriesBadge({ label = "Inquiries" }: { label?: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/admin/inquiries/new-count", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { count: number };
        if (!cancelled) setCount(data.count ?? 0);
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
      <span className={count > 0 ? "font-semibold text-ink" : ""}>{label}</span>
      {count > 0 && (
        <span className="ml-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-rust px-1.5 text-[10px] font-semibold text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </>
  );
}
