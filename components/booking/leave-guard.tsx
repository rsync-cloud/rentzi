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

  // Only warn when the customer is on Step 3 (review + terms + payment).
  // Steps 1-2 are cheap to rebuild from a fresh draft - a browser-back from
  // those should be silent. Step 3 records legal consent AND creates a Stripe
  // payment intent - losing progress there is expensive.
  const isCommittedStep =
    /^\/booking\/[^/]+(\/(details|payment))?$/.test(pathname) &&
    !pathname.startsWith("/booking/new") &&
    !pathname.startsWith("/booking/expired") &&
    !pathname.startsWith("/booking/resume");

  useEffect(() => {
    if (!isCommittedStep) {
      if (typeof window !== "undefined") window.__paymentInProgress = false;
      return;
    }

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
  }, [isCommittedStep]);

  return null;
}
