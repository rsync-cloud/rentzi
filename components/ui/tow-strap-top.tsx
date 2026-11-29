"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

export function TowStrapTop() {
  const [visible, setVisible] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    function onScroll() {
      setVisible(window.scrollY > 420);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={scrollToTop}
          aria-label="Scroll back to top"
          initial={reduceMotion ? false : { opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: 16, scale: 0.9 }}
          whileHover={reduceMotion ? undefined : { y: -4 }}
          whileTap={reduceMotion ? undefined : { scale: 0.95 }}
          transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
          className="group fixed right-5 bottom-5 z-40 flex flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
        >
          {/* Woven tow-strap fabric loop */}
          <span className="flex flex-col items-center rounded-t-full border-2 border-b-0 border-rust bg-rust/15 px-3 pt-2 pb-1 backdrop-blur-xs transition-colors group-hover:bg-rust/25">
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="h-3.5 w-3.5 text-rust transition-transform duration-200 group-hover:-translate-y-0.5"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 13V3m0 0L4 7m4-4l4 4" />
            </svg>
          </span>
          {/* Stitched webbing tag */}
          <span className="rounded-b-lg border border-rust-dark bg-rust px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white shadow-md">
            TOP
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
