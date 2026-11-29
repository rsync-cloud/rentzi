"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";

/**
 * Subtle automotive divider: an NZ highway horizon line with a miniature
 * car silhouette that glides smoothly across as the user scrolls past.
 */
export function RoadDivider() {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const carX = useTransform(scrollYProgress, [0, 1], ["6%", "88%"]);

  return (
    <div ref={ref} aria-hidden="true" className="relative mx-auto max-w-[1200px] px-4 py-2 md:px-6">
      <div className="relative h-7 overflow-hidden">
        {/* Dashed highway line */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-dashed border-fog" />

        {/* Gliding car icon */}
        <motion.div
          style={reduceMotion ? { left: "48%" } : { left: carX }}
          className="absolute top-1/2 -translate-y-1/2 rounded-full border border-fog bg-bone px-2 py-0.5 text-rust shadow-2xs"
        >
          <svg viewBox="0 0 28 14" fill="none" className="h-3.5 w-7" aria-hidden="true">
            <path
              d="M2 10.5L3 7.5L7 6.5L10.5 3.5H18.5L22 6.5L25.5 7.5L26 10.5H23.5A2.2 2.2 0 0 1 19.1 10.5H9.9A2.2 2.2 0 0 1 5.5 10.5H2Z"
              fill="currentColor"
            />
          </svg>
        </motion.div>
      </div>
    </div>
  );
}
