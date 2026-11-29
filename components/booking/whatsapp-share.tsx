"use client";

import { useEffect, useState } from "react";

export function WhatsAppShare({
  bookingId,
  reference,
  vehicleName,
  pickupDateStr,
  returnDateStr,
}: {
  bookingId: string;
  reference: string;
  vehicleName: string;
  pickupDateStr: string;
  returnDateStr: string;
}) {
  const [href, setHref] = useState("https://wa.me/");

  useEffect(() => {
    const url = `${window.location.origin}/booking/${bookingId}/confirmation`;
    const text = `I just booked a ${vehicleName} with FernDrive NZ for ${pickupDateStr} → ${returnDateStr}. Reference: ${reference}. ${url}`;
    setHref(`https://wa.me/?text=${encodeURIComponent(text)}`);
  }, [bookingId, vehicleName, pickupDateStr, returnDateStr, reference]);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-xl border border-ink bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
    >
      Share on WhatsApp
    </a>
  );
}
