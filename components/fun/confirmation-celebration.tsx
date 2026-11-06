"use client";

import { useEffect, useState } from "react";
import { Confetti } from "./confetti";

export function ConfirmationCelebration({ bookingId }: { bookingId: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Only celebrate once per booking per browser session. Refresh = no confetti.
    const key = `fd_celebrated_${bookingId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // sessionStorage disabled - just show once
    }
    setShow(true);
  }, [bookingId]);

  if (!show) return null;
  return <Confetti />;
}
