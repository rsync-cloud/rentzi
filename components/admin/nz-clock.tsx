"use client";

import { useEffect, useState } from "react";

export function NzClock() {
  const [time, setTime] = useState<string>("");

  useEffect(() => {
    function update() {
      setTime(
        new Intl.DateTimeFormat("en-NZ", {
          timeZone: "Pacific/Auckland",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date())
      );
    }
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  if (!time) return null;
  return (
    <span
      className="price-mono text-xs text-stone tabular-nums"
      title="Live NZ time"
    >
      {time} NZ
    </span>
  );
}
