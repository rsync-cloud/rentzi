import Image from "next/image";

export function VehicleGallery({ photos, alt }: { photos: string[]; alt: string }) {
  if (photos.length === 0) {
    return <div className="aspect-[16/10] w-full rounded-sm border border-fog bg-fog/40" />;
  }
  const [hero, ...rest] = photos;
  return (
    <div className="grid gap-2">
      <div className="relative aspect-[16/10] overflow-hidden rounded-sm border border-fog">
        <Image src={hero} alt={alt} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
      </div>
      {rest.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {rest.slice(0, 3).map((src, i) => (
            <div key={src} className="relative aspect-[4/3] overflow-hidden rounded-sm border border-fog">
              <Image src={src} alt={`${alt} ${i + 2}`} fill sizes="(min-width: 1024px) 20vw, 33vw" className="object-cover" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
