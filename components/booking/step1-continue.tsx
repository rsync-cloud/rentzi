"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function Step1Continue({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [navigating, setNavigating] = useState(false);

  function handleClick() {
    setNavigating(true);
    // ExtrasForm debounces saves at 400ms. Give it 500ms to flush before
    // navigating, so any last-second change is persisted.
    window.setTimeout(() => {
      router.push(`/booking/${bookingId}/details`);
    }, 500);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={navigating}
      className="rounded-full bg-rust px-7 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
    >
      {navigating ? "Saving..." : "Continue"}
    </button>
  );
}
