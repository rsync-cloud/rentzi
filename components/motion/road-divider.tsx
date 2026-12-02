"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

export function RoadDivider() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  // Scroll-linked horizontal position across the highway on both mobile and desktop
  const carLeft = useTransform(scrollYProgress, [0, 1], ["4%", "82%"]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="relative w-full overflow-hidden border-y border-stone/30 bg-[#252927] py-1.5"
    >
      {/* Top & bottom roadside grass/verge strips */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-bush/55" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-bush/55" />

      <div className="relative mx-auto h-11 max-w-[1200px] overflow-hidden px-2">
        {/* White road shoulder lines */}
        <div className="absolute inset-x-0 top-1.5 border-t border-white/35" />
        <div className="absolute inset-x-0 bottom-1.5 border-b border-white/35" />

        {/* Highway dashed centreline */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-2 border-dashed border-amber-300/75" />

        {/* Car moves strictly with scroll */}
        <motion.div
          style={{ left: carLeft }}
          className="absolute top-1/2 -translate-y-1/2"
        >
          <svg
            viewBox="0 0 112 40"
            fill="none"
            className="h-8 w-24 drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]"
            aria-hidden="true"
          >
            {/* Contact shadow */}
            <ellipse cx="56" cy="34.5" rx="46" ry="3.2" fill="rgba(0,0,0,0.48)" />

            {/* Lower rocker & bumper */}
            <path
              d="M12 27.5C12 24.4 14 21.6 17.8 20.6L28.5 18L39.5 9.8C41.8 8.1 44.6 7.2 47.5 7.2H71.5C75.2 7.2 78.6 8.7 81.1 11.4L88.5 19.2L97.5 21C100.2 21.6 102 23.8 102 26.5V28.5C102 30 100.8 31.2 99.3 31.2H14.7C13.2 31.2 12 30 12 28.5V27.5Z"
              fill="#B94A27"
            />

            {/* Upper sculpted body & roof */}
            <path
              d="M40.5 9.8H71C74.2 9.8 77.2 11.1 79.3 13.4L85.5 19.8H30.5L40.5 9.8Z"
              fill="#D45D36"
            />

            {/* Side greenhouse windows with pillar dividers */}
            <path d="M41.5 11.4H54.5V18.2H33.8L41.5 11.4Z" fill="#182226" />
            <path d="M57 11.4H70.5C73 11.4 75.4 12.4 77.1 14.2L81.4 18.2H57V11.4Z" fill="#182226" />
            {/* Diagonal glass reflection */}
            <path d="M60 12.2L65.5 12.2L61.2 17.4H58L60 12.2Z" fill="rgba(255,255,255,0.22)" />

            {/* Body crease & door handles */}
            <path d="M27 23.2H87" stroke="#8C351A" strokeWidth="1.2" strokeLinecap="round" />
            <rect x="48" y="20" width="5" height="1.4" rx="0.7" fill="#F4EFE6" />
            <rect x="64" y="20" width="5" height="1.4" rx="0.7" fill="#F4EFE6" />

            {/* Front headlight & rear taillight */}
            <path d="M97.5 22L101.2 23.2V26H97.5V22Z" fill="#FEF08A" />
            <path d="M12.5 22H15.5V25.8H12.5V22Z" fill="#EF4444" />

            {/* Wheel wells */}
            <circle cx="30" cy="30.5" r="8.2" fill="#141716" />
            <circle cx="82" cy="30.5" r="8.2" fill="#141716" />

            {/* Rubber tyres */}
            <circle cx="30" cy="30.5" r="6.6" fill="#0F1110" stroke="#3F4744" strokeWidth="1.2" />
            <circle cx="82" cy="30.5" r="6.6" fill="#0F1110" stroke="#3F4744" strokeWidth="1.2" />

            {/* Alloy rims & lug hubs */}
            <circle cx="30" cy="30.5" r="3.5" fill="#E5E7EB" />
            <circle cx="82" cy="30.5" r="3.5" fill="#E5E7EB" />
            <circle cx="30" cy="30.5" r="1.3" fill="#374151" />
            <circle cx="82" cy="30.5" r="1.3" fill="#374151" />
          </svg>
        </motion.div>
      </div>
    </div>
  );
}
