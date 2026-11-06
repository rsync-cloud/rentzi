"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Lightbox is theme-agnostic: always renders on a dark photo backdrop.
// Controls use fixed light ivory (#F5F1E9) instead of theme tokens so they
// stay visible in both light and dark site modes.

export function Lightbox({
  photos,
  alt,
  initialIndex = 0,
  onClose,
}: {
  photos: string[];
  alt: string;
  initialIndex?: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dialogRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);
  const touchRef = useRef<{ dist: number; zoom: number } | null>(null);

  const hasMultiple = photos.length > 1;
  const src = photos[index];

  const close = useCallback(() => onClose(), [onClose]);

  const goTo = useCallback((newIndex: number) => {
    setIndex(newIndex);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const next = useCallback(() => {
    goTo((index + 1) % photos.length);
  }, [index, photos.length, goTo]);

  const prev = useCallback(() => {
    goTo((index - 1 + photos.length) % photos.length);
  }, [index, photos.length, goTo]);

  const zoomIn = useCallback(() => setZoom((z) => Math.min(5, +(z + 0.5).toFixed(2))), []);
  const zoomOut = useCallback(() => setZoom((z) => {
    const next = Math.max(1, +(z - 0.5).toFixed(2));
    if (next === 1) setPan({ x: 0, y: 0 });
    return next;
  }), []);
  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight" && hasMultiple) next();
      else if (e.key === "ArrowLeft" && hasMultiple) prev();
      else if (e.key === "+" || e.key === "=") zoomIn();
      else if (e.key === "-") zoomOut();
      else if (e.key === "0") resetZoom();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, next, prev, hasMultiple, zoomIn, zoomOut, resetZoom]);

  // Body scroll lock
  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  // Wheel zoom
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.deltaY < 0) zoomIn();
      else zoomOut();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomIn, zoomOut]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    dragRef.current = { sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    setPan({
      x: dragRef.current.px + (e.clientX - dragRef.current.sx),
      y: dragRef.current.py + (e.clientY - dragRef.current.sy),
    });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    dragRef.current = null;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      touchRef.current = { dist, zoom };
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && touchRef.current) {
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const newZoom = Math.max(1, Math.min(5, touchRef.current.zoom * (dist / touchRef.current.dist)));
      setZoom(+newZoom.toFixed(2));
    }
  };

  const onTouchEnd = () => {
    touchRef.current = null;
    if (zoom === 1) setPan({ x: 0, y: 0 });
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Photo viewer: ${alt}`}
      className="fixed inset-0 z-[100] flex flex-col bg-black/95"
    >
      <div className="flex items-center justify-between px-4 py-3 text-[#F5F1E9]">
        <p className="text-sm opacity-80 tabular-nums">
          {index + 1} / {photos.length}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#F5F1E9]/30 text-[#F5F1E9] hover:bg-[#F5F1E9]/10 disabled:opacity-30"
          >
            <span aria-hidden="true">&minus;</span>
          </button>
          <span className="w-14 text-center text-xs tabular-nums opacity-70" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoom >= 5}
            aria-label="Zoom in"
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#F5F1E9]/30 text-[#F5F1E9] hover:bg-[#F5F1E9]/10 disabled:opacity-30"
          >
            <span aria-hidden="true">+</span>
          </button>
          <button
            type="button"
            onClick={resetZoom}
            disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
            className="flex h-9 items-center justify-center rounded-sm border border-[#F5F1E9]/30 px-3 text-xs text-[#F5F1E9] hover:bg-[#F5F1E9]/10 disabled:opacity-30"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="ml-2 flex h-9 w-9 items-center justify-center rounded-sm border border-[#F5F1E9]/30 text-[#F5F1E9] hover:bg-[#F5F1E9]/10"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <div
        className="relative flex-1 select-none overflow-hidden touch-none"
        onClick={(e) => {
          if (e.target === e.currentTarget && zoom === 1) close();
        }}
        onDoubleClick={resetZoom}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ cursor: zoom > 1 ? "grab" : "zoom-in" }}
      >
        <div
          className="flex h-full w-full items-center justify-center"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transition: "transform 100ms ease-out",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            draggable={false}
            className="max-h-full max-w-full object-contain"
            onClick={(e) => {
              e.stopPropagation();
              if (zoom === 1) setZoom(2);
            }}
          />
        </div>

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); prev(); }}
              aria-label="Previous photo"
              className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#F5F1E9]/10 text-[#F5F1E9] hover:bg-[#F5F1E9]/20"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); next(); }}
              aria-label="Next photo"
              className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#F5F1E9]/10 text-[#F5F1E9] hover:bg-[#F5F1E9]/20"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </>
        )}
      </div>

      <div className="px-4 py-2 text-center text-[11px] text-[#F5F1E9]/60">
        Click image to zoom - Scroll or pinch - Drag to pan - Esc to close
      </div>
    </div>
  );
}
