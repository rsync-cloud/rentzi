"use client";

import Image from "next/image";
import { useState } from "react";
import { Lightbox } from "./lightbox";

export function VehicleGallery({ photos, alt }: { photos: string[]; alt: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  if (photos.length === 0) {
    return (
      <div className="flex aspect-[16/10] w-full items-center justify-center rounded-2xl border border-fog bg-fog/30 text-sm text-stone">
        No photos available
      </div>
    );
  }

  const currentPhoto = photos[activeIndex] ?? photos[0];

  return (
    <>
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setLightboxIndex(activeIndex)}
          aria-label="Enlarge vehicle photo"
          className="group relative block aspect-[16/10] w-full cursor-zoom-in overflow-hidden rounded-2xl border border-fog bg-white shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bone"
        >
          <Image
                        unoptimized
            src={currentPhoto}
            alt={alt}
            fill
            priority
            sizes="(min-width: 1024px) 62vw, 100vw"
            className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.025]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/55 via-black/15 to-transparent px-4 py-3 text-xs text-white">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#071E2E]/90 px-3 py-1 font-semibold text-[#F2F0EA] shadow-sm dark:border-[#B9F12F]/40 dark:bg-[#071E2E]/95">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-3.5 w-3.5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 13.5L17 17m-2.5-8a5.5 5.5 0 11-11 0 5.5 5.5 0 0111 0z" />
              </svg>
              <span>Click to expand</span>
            </span>
            {photos.length > 1 && (
              <span className="price-mono rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-xs">
                {activeIndex + 1} / {photos.length}
              </span>
            )}
          </div>
        </button>

        {photos.length > 1 && (
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
            {photos.map((src, i) => {
              const selected = i === activeIndex;
              return (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  onDoubleClick={() => setLightboxIndex(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={selected}
                  className={`group relative aspect-[4/3] overflow-hidden rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust/40 ${
                    selected
                      ? "border-rust ring-2 ring-rust/30"
                      : "border-fog opacity-75 hover:border-stone hover:opacity-100"
                  }`}
                >
                  <Image
                        unoptimized
                    src={src}
                    alt={`${alt} thumbnail ${i + 1}`}
                    fill
                    sizes="(min-width: 1024px) 14vw, 25vw"
                    className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {lightboxIndex !== null && (
        <Lightbox
          photos={photos}
          alt={alt}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </>
  );
}
