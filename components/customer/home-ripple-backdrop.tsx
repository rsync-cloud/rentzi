"use client";

import { useEffect, useState } from "react";

export function HomeRippleBackdrop() {
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev.slice(-5), { id, x: e.clientX, y: e.clientY + window.scrollY }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 1400);
    }

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="water-ripple-surface pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {/* Vibrant aquatic emerald/lime ambient depth */}
      <div className="absolute -left-24 -top-24 h-[520px] w-[520px] rounded-full bg-[#00F5D4]/30 blur-3xl" />
      <div className="absolute right-[-6%] top-[14%] h-[480px] w-[480px] rounded-full bg-[#9EF01A]/40 blur-3xl" />
      <div className="absolute bottom-[8%] left-[18%] h-[500px] w-[500px] rounded-full bg-[#00E5B0]/25 blur-3xl" />

      {/* Continuous concentric water ripple rings across the homepage */}
      <span
        className="water-ripple-ring left-[18%] top-[12%] h-72 w-72"
        style={{ animationDelay: "0s" }}
      />
      <span
        className="water-ripple-ring left-[18%] top-[12%] h-72 w-72"
        style={{ animationDelay: "1.9s" }}
      />
      <span
        className="water-ripple-ring left-[80%] top-[22%] h-80 w-80"
        style={{ animationDelay: "0.9s" }}
      />
      <span
        className="water-ripple-ring left-[80%] top-[22%] h-80 w-80"
        style={{ animationDelay: "2.8s" }}
      />
      <span
        className="water-ripple-ring left-[48%] top-[62%] h-96 w-96"
        style={{ animationDelay: "1.4s" }}
      />

      {/* Interactive click ripples anywhere on the homepage */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="water-click-ripple"
          style={{ left: `${r.x}px`, top: `${r.y}px` }}
        />
      ))}
    </div>
  );
}
