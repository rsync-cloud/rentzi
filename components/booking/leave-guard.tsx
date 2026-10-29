"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

declare global {
  interface Window {
    __paymentInProgress?: boolean;
  }
}

export function LeaveGuard() {
  const pathname = usePathname();

  const isTerminal =
    pathname.endsWith("/confirmation") ||
    pathname.endsWith("/expired") ||
    pathname.endsWith("/cancel") ||
    pathname.endsWith("/receipt");

  useEffect(() => {
    if (isTerminal) return;

    const handler = (e: BeforeUnloadEvent) => {
      // Don't warn while payment is actively being submitted - Stripe is
      // navigating the user to review/3DS, which is the intended outcome.
      if (typeof window !== "undefined" && window.__paymentInProgress) {
        return;
      }
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isTerminal]);

  return null;
}
