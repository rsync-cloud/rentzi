"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getLicenceUploadUrl, recordLicenceUpload } from "@/app/(customer)/account/documents/actions";

function Slot({
  side, label, currentUrl,
}: {
  side: "front" | "back";
  label: string;
  currentUrl: string | null;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    if (file.size > 10 * 1024 * 1024) { setError("Max 10 MB"); return; }
    setUploading(true);
    try {
      const res = await getLicenceUploadUrl(side, file.type);
      if (!res.ok) { setError(res.error); return; }
      const upload = await fetch(res.signedUrl, {
        method: "PUT",
        body: file,
        headers: { "content-type": file.type },
      });
      if (!upload.ok) { setError("Upload failed"); return; }
      const recorded = await recordLicenceUpload(side, res.publicUrl);
      if (!recorded.ok) { setError(recorded.error); return; }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <p className="mb-2 text-xs font-medium text-stone">{label}</p>
      {currentUrl ? (
        <div className="relative aspect-[4/3] overflow-hidden rounded-sm border border-fog bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={currentUrl} alt={label} className="absolute inset-0 h-full w-full object-contain" />
        </div>
      ) : (
        <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed border-fog bg-bone text-center text-sm text-stone hover:border-stone">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            disabled={uploading}
          />
          {uploading ? "Uploading…" : "+ Upload"}
        </label>
      )}
      {error && <p className="mt-2 text-xs text-error">{error}</p>}
    </div>
  );
}

export function LicenceUploader({
  frontUrl, backUrl,
}: {
  frontUrl: string | null;
  backUrl: string | null;
}) {
  return (
    <div className="grid gap-6 rounded-sm border border-fog bg-white p-5 md:grid-cols-2">
      <Slot side="front" label="Licence front" currentUrl={frontUrl} />
      <Slot side="back" label="Licence back" currentUrl={backUrl} />
    </div>
  );
}
