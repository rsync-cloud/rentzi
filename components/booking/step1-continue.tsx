"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function Step1Continue({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [navigating, setNavigating] = useState(false);
  const [isPending, startTransition] = useTransition();
  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (delayRef.current) clearTimeout(delayRef.current);
      if (resetRef.current) clearTimeout(resetRef.current);
    };
  }, []);

  function handleClick() {
    if (navigating || isPending) return;
    setNavigating(true);

    // ExtrasForm debounces saves at 400ms; give it a brief window to flush.
    delayRef.current = setTimeout(() => {
      startTransition(() => {
        router.push(`/booking/${bookingId}/details`);
      });
    }, 450);

    // Safety escape hatch so the button never deadlocks on a canceled fetch.
    resetRef.current = setTimeout(() => {
      setNavigating(false);
    }, 8000);
  }

  const busy = navigating || isPending;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className="rounded-full bg-rust px-7 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
    >
      {busy ? "Saving..." : "Continue"}
    </button>
  );
}
