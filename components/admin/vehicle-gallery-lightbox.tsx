"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function VehicleGalleryLightbox({
  photos,
  alt,
}: {
  photos: string[];
  alt: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
        setZoom(1);
      } else if (e.key === "+" || e.key === "=") {
        setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      } else if (e.key === "-") {
        setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [activeIndex]);

  if (photos.length === 0) return null;

  const currentSrc = activeIndex !== null ? photos[activeIndex] : null;

  return (
    <section className="rounded-3xl border border-[#0B3048]/12 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0E5468]">
          GALLERY ({photos.length}) · CLICK TO ZOOM
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
        {photos.map((src, idx) => (
          <button
            key={src}
            type="button"
            onClick={() => {
              setActiveIndex(idx);
              setZoom(1);
            }}
            className="group relative aspect-square overflow-hidden rounded-2xl border border-[#0B3048]/12 bg-[#F4F7FA] focus:outline-none focus:ring-2 focus:ring-[#0E5468]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          </button>
        ))}
      </div>

      {currentSrc && typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[110] flex flex-col bg-[#0B3048]/92 text-white backdrop-blur-xs"
            onClick={() => {
              setActiveIndex(null);
              setZoom(1);
            }}
          >
            <div
              className="flex items-center justify-between border-b border-white/15 px-5 py-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-xs font-semibold text-white/85">
                {alt} · Photo {(activeIndex ?? 0) + 1} of {photos.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-sm font-bold hover:bg-white/20"
                  aria-label="Zoom out"
                >
                  −
                </button>
                <span className="min-w-[3.5rem] text-center font-mono text-xs tabular-nums text-[#B9F12F]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-sm font-bold hover:bg-white/20"
                  aria-label="Zoom in"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveIndex(null);
                    setZoom(1);
                  }}
                  className="ml-2 inline-flex h-8 items-center rounded-full bg-[#B9F12F] px-3.5 text-xs font-bold text-[#0B3048]"
                >
                  Close (Esc)
                </button>
              </div>
            </div>

            <div
              className="flex flex-1 items-center justify-center overflow-auto p-6"
              onClick={(e) => e.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentSrc}
                alt={alt}
                style={{ transform: `scale(${zoom})` }}
                className="max-h-[82vh] max-w-full rounded-2xl object-contain transition-transform duration-150"
              />
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
