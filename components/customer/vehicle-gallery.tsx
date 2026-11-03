"use client";

import Image from "next/image";
import { useState } from "react";
import { Lightbox } from "./lightbox";

export function VehicleGallery({ photos, alt }: { photos: string[]; alt: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (photos.length === 0) {
    return <div className="aspect-[16/10] w-full rounded-sm border border-fog bg-fog/40" />;
  }

  const [hero, ...rest] = photos;

  return (
    <>
      <div className="grid gap-2">
        <button
          type="button"
          onClick={() => setOpenIndex(0)}
          aria-label="Enlarge main photo"
          className="group relative aspect-[16/10] cursor-zoom-in overflow-hidden rounded-sm border border-fog focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bone"
        >
          <Image
            src={hero}
            alt={alt}
            fill
            priority
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.02]"
          />
        </button>
        {rest.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {rest.slice(0, 3).map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setOpenIndex(i + 1)}
                aria-label={`Enlarge photo ${i + 2}`}
                className="group relative aspect-[4/3] cursor-zoom-in overflow-hidden rounded-sm border border-fog focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bone"
              >
                <Image
                  src={src}
                  alt={`${alt} ${i + 2}`}
                  fill
                  sizes="(min-width: 1024px) 20vw, 33vw"
                  className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.02]"
                />
              </button>
            ))}
          </div>
        )}
        <p className="mt-1 text-[11px] text-stone">Click any photo to enlarge</p>
      </div>

      {openIndex !== null && (
        <Lightbox
          photos={photos}
          alt={alt}
          initialIndex={openIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </>
  );
}
