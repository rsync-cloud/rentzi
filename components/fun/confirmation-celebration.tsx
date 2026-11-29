"use client";

import { useEffect, useState } from "react";
import { Confetti } from "./confetti";

export function ConfirmationCelebration({ bookingId }: { bookingId: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setShow(true), 60);
    return () => window.clearTimeout(t);
  }, [bookingId]);

  if (!show) return null;
  return <Confetti />;
}
