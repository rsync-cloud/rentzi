"use client";

import { useState } from "react";
import Image from "next/image";
import { requestUploadUrls } from "@/app/(admin)/admin/(shell)/vehicles/actions";

const MAX_FILES = 10;
const MAX_SIZE = 10 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export function ImageUploader({
  rego,
  photos,
  onChange,
}: {
  rego: string;
  photos: string[];
  onChange: (urls: string[]) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList) {
    setError(null);
    const list = Array.from(files);

    if (photos.length + list.length > MAX_FILES) {
      setError(`Maximum ${MAX_FILES} photos.`);
      return;
    }
    for (const f of list) {
      if (!ALLOWED.includes(f.type)) { setError(`Unsupported type: ${f.type}`); return; }
      if (f.size > MAX_SIZE) { setError(`${f.name} exceeds 10 MB.`); return; }
    }
    if (!rego) { setError("Enter the rego before uploading photos."); return; }

    setUploading(true);
    try {
      const res = await requestUploadUrls(
        rego,
        list.map((f) => ({ name: f.name, size: f.size, type: f.type })),
      );
      if (!res.ok) { setError(res.error); return; }

      await Promise.all(
        list.map((file, i) =>
          fetch(res.urls[i].signedUrl, {
            method: "PUT",
            body: file,
            headers: { "content-type": file.type },
          }).then((r) => {
            if (!r.ok) throw new Error(`Upload failed: ${file.name}`);
          }),
        ),
      );
      onChange([
        ...photos,
        ...res.urls.map((u) => {
          const raw = (u.publicUrl || u.path || "").trim();
          if (raw.startsWith("/") || /^https?:\/\//i.test(raw)) return raw;
          const cleanKey = raw.replace(/^documents\//, "").replace(/^\/+/, "");
          return `/api/storage/read?key=${encodeURIComponent(cleanKey)}`;
        }),
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function remove(url: string) {
    onChange(photos.filter((p) => p !== url));
  }

  function setAsCover(url: string) {
    if (photos[0] === url) return;
    const rest = photos.filter((p) => p !== url);
    onChange([url, ...rest]);
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="text-xs font-medium text-stone">
          Photos ({photos.length}/{MAX_FILES})
        </label>
        <p className="text-[11px] text-stone">
          The first photo is the cover - shown on fleet cards and at the top of the vehicle page.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((url, i) => {
          const isCover = i === 0;
          return (
            <div
              key={url}
              className={`group relative aspect-square overflow-hidden rounded-sm border ${isCover ? "border-rust" : "border-fog"}`}
            >
              <Image
                src={
                  url.startsWith("/") || /^https?:\/\//i.test(url)
                    ? url
                    : `/api/storage/read?key=${encodeURIComponent(url.replace(/^documents\//, "").replace(/^\/+/, ""))}`
                }
                alt={`Vehicle photo ${i + 1}`}
                fill
                unoptimized
                sizes="150px"
                className="object-cover"
              />

              {isCover && (
                <span className="absolute left-1 top-1 rounded-sm bg-rust px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                  Cover
                </span>
              )}

              {!isCover && (
                <button
                  type="button"
                  onClick={() => setAsCover(url)}
                  className="absolute inset-x-1 bottom-1 rounded-sm bg-bone/95 px-2 py-1 text-[10px] font-medium text-ink opacity-0 transition-opacity group-hover:opacity-100"
                >
                  Set as cover
                </button>
              )}

              <button
                type="button"
                onClick={() => remove(url)}
                className="absolute right-1 top-1 rounded-sm bg-error px-2 py-0.5 text-xs font-medium text-white"
                aria-label="Remove photo"
              >
                ×
              </button>
            </div>
          );
        })}

        {photos.length < MAX_FILES && (
          <label className="flex aspect-square cursor-pointer items-center justify-center rounded-sm border border-dashed border-fog text-xs text-stone hover:border-stone">
            <input
              type="file"
              accept={ALLOWED.join(",")}
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
              disabled={uploading}
            />
            {uploading ? "Uploading…" : "+ Add"}
          </label>
        )}
      </div>

      {error && <p className="mt-2 text-xs text-error">{error}</p>}
    </div>
  );
}
