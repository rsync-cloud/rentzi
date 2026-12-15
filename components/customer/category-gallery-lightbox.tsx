"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";

export function CategoryGalleryLightbox({
  images,
  alt,
  fallbackLabel,
}: {
  images: string[];
  alt: string;
  fallbackLabel: string;
}) {
  const slides = Array.from(new Set(images.filter(Boolean)));
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoom, setZoom] = useState(1);

  const count = slides.length;
  const currentIndex = count > 0 ? activeIndex % count : 0;
  const currentSrc = slides[currentIndex] ?? null;

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setZoom(1);
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setZoom(1);
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    setZoom(1);
  }, []);

  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))));
  }, []);

  useEffect(() => {
    if (!lightboxOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomIn();
      } else if (e.key === "-") {
        e.preventDefault();
        zoomOut();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, closeLightbox, goPrev, goNext, zoomIn, zoomOut]);

  if (!currentSrc) {
    return (
      <div className="flex aspect-[16/10] w-full items-center justify-center rounded-2xl border border-fog bg-bone text-xs font-medium text-stone">
        {fallbackLabel}
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        <div className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-fog bg-bone shadow-2xs">
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setLightboxOpen(true);
            }}
            aria-label={`Open ${alt} gallery in fullscreen`}
            className="relative block h-full w-full cursor-zoom-in focus:outline-none"
          >
            <Image
              key={currentSrc}
              src={currentSrc}
              alt={`${alt} (${currentIndex + 1} of ${count})`}
              fill
              unoptimized
              priority
              sizes="(max-width: 1024px) 100vw, 55vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-[#071E2E]/90 px-3 py-1 text-[11px] font-semibold text-[#F2F0EA] shadow-sm dark:border-[#B9F12F]/40 dark:bg-[#071E2E]/95 dark:text-[#F2F0EA]">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-3.5 w-3.5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75h4.5m-4.5 0v4.5m0-4.5L9 9m7.25 7.25h-4.5m4.5 0v-4.5m0 4.5L11 11" />
              </svg>
              <span>Click to expand</span>
            </span>
          </button>

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous image"
                className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-white/85 text-ink shadow-md backdrop-blur-md transition hover:bg-white"
              >
                &larr;
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next image"
                className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-white/85 text-ink shadow-md backdrop-blur-md transition hover:bg-white"
              >
                &rarr;
              </button>
            </>
          )}
        </div>

        {count > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {slides.map((src, idx) => {
              const selected = idx === currentIndex;
              return (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View slide ${idx + 1}`}
                  className={`relative aspect-[16/10] w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    selected
                      ? "border-rust ring-2 ring-rust/25"
                      : "border-fog opacity-75 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={src}
                    alt={`${alt} thumbnail ${idx + 1}`}
                    fill
              unoptimized
                    sizes="96px"
                    className="object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} fullscreen slideshow`}
          className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-md"
        >
          <div className="flex items-center justify-between border-b border-white/15 px-4 py-3 text-white md:px-6">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold">{alt}</span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs price-mono">
                {currentIndex + 1} / {count}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out"
                className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-40"
              >
                Zoom &minus;
              </button>
              <span className="min-w-[3.2rem] text-center text-xs price-mono text-white/80">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= 3}
                aria-label="Zoom in"
                className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-40"
              >
                Zoom +
              </button>
              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close fullscreen gallery"
                className="ml-2 rounded-lg bg-rust px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rust-dark"
              >
                Close (Esc)
              </button>
            </div>
          </div>

          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) closeLightbox();
            }}
            className="relative flex flex-1 items-center justify-center overflow-auto p-4 md:p-8"
          >
            {count > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous slide"
                className="fixed left-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-white/15 text-lg font-semibold text-white backdrop-blur-md transition hover:bg-white/30"
              >
                &larr;
              </button>
            )}

            <div
              style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
              className="relative h-[72vh] w-full max-w-5xl transition-transform duration-200"
            >
              <Image
                src={currentSrc}
                alt={`${alt} slide ${currentIndex + 1}`}
                fill
              unoptimized
                sizes="100vw"
                className="object-contain select-none"
              />
            </div>

            {count > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label="Next slide"
                className="fixed right-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-white/15 text-lg font-semibold text-white backdrop-blur-md transition hover:bg-white/30"
              >
                &rarr;
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
