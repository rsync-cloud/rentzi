"use client";

import { useEffect, useState } from "react";

type PhotoItem = {
  url: string;
  alt: string;
  label?: string;
};

export function InspectionPhotoGallery({
  photos,
  groupLabel,
}: {
  photos: PhotoItem[];
  groupLabel: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const activePhoto =
    activeIndex !== null && photos[activeIndex] ? photos[activeIndex] : null;

  function openAt(idx: number) {
    setActiveIndex(idx);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function closeModal() {
    setActiveIndex(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setDragging(false);
  }

  function zoomIn() {
    setZoom((z) => {
      const next = Math.min(3, Number((z + 0.5).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }

  function zoomOut() {
    setZoom((z) => {
      const next = Math.max(0.5, Number((z - 0.5).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }

  function resetZoom() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  useEffect(() => {
    if (activeIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomIn();
      } else if (e.key === "-") {
        e.preventDefault();
        zoomOut();
      } else if (e.key === "0") {
        e.preventDefault();
        resetZoom();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex]);

  if (photos.length === 0) return null;

  return (
    <>
      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
        {photos.map((photo, i) => (
          <button
            key={`${photo.url}-${i}`}
            type="button"
            onClick={() => openAt(i)}
            className="group relative block aspect-square overflow-hidden rounded-xl border border-fog bg-bone text-left transition-colors hover:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt={photo.alt}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          </button>
        ))}
      </div>

      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.alt}
          onClick={closeModal}
          className="fixed inset-0 z-50 flex flex-col bg-ink/85 p-4 backdrop-blur-xs sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 rounded-2xl border border-white/15 bg-ink/95 px-4 py-2.5 text-white shadow-lg"
          >
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-bone/70">
                {groupLabel}
              </p>
              <p className="truncate text-xs font-medium text-white">
                {activePhoto.alt}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= 0.5}
                aria-label="Zoom out"
                title="Zoom out (-)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-sm font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-40"
              >
                &minus;
              </button>
              <button
                type="button"
                onClick={resetZoom}
                title="Reset zoom (0)"
                className="min-w-[54px] rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-mono font-semibold text-white transition-colors hover:bg-white/20"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= 3}
                aria-label="Zoom in"
                title="Zoom in (+)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-sm font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-40"
              >
                +
              </button>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close image viewer"
                title="Close (Esc)"
                className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-rust text-base font-bold text-white transition-colors hover:bg-rust-dark"
              >
                &times;
              </button>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => {
              if (zoom <= 1) return;
              setDragging(true);
              setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }}
            onMouseMove={(e) => {
              if (!dragging) return;
              setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
            className="relative mx-auto mt-3 flex max-h-[78vh] w-full max-w-5xl flex-1 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black/50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePhoto.url}
              alt={activePhoto.alt}
              draggable={false}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                cursor: zoom > 1 ? (dragging ? "grabbing" : "grab") : "zoom-in",
              }}
              onClick={() => {
                if (!dragging) {
                  if (zoom < 2) zoomIn();
                  else resetZoom();
                }
              }}
              className="max-h-[74vh] max-w-full select-none object-contain transition-transform duration-150"
            />
          </div>

          <p
            onClick={(e) => e.stopPropagation()}
            className="mx-auto mt-2 text-center text-[11px] text-bone/75"
          >
            Press <strong className="text-white">Esc</strong> or click <strong className="text-white">&times;</strong> to close &middot; Use <strong className="text-white">+</strong> / <strong className="text-white">&minus;</strong> to zoom
          </p>
        </div>
      )}
    </>
  );
}
