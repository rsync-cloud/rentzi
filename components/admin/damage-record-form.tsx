"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addDamageRecord } from "@/app/(admin)/admin/(shell)/maintenance/actions";
import { DatePicker } from "@/components/customer/date-picker";

export function DamageRecordForm({
  vehicleId,
  currentOdometer,
  canWrite,
}: {
  vehicleId: string;
  currentOdometer: number;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    odometer: "",
    cost: "",
    provider: "",
    notes: "",
    photoUrls: "",
  });
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  const canSubmit =
    form.date.length > 0 &&
    form.odometer.length > 0 &&
    form.notes.trim().length > 0 &&
    !uploading;

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    setSuccess(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setSelectedFiles(files);
    setSuccess(false);
  }

  async function uploadSelectedFiles(): Promise<string[] | null> {
    if (selectedFiles.length === 0) return [];
    setUploading(true);
    try {
      const fd = new FormData();
      for (const file of selectedFiles) {
        fd.append("files", file);
      }
      const res = await fetch("/api/admin/maintenance/damage-photos", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { ok: boolean; urls?: string[]; error?: string };
      if (!res.ok || !data.ok || !data.urls) {
        setError(data.error ?? "Failed to upload damage photos.");
        return null;
      }
      return data.urls;
    } catch {
      setError("Network error while uploading damage photos.");
      return null;
    } finally {
      setUploading(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);

    startTransition(async () => {
      const uploadedUrls = await uploadSelectedFiles();
      if (!uploadedUrls) return;

      const manualUrls = form.photoUrls
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const mergedPhotoUrls = Array.from(new Set([...uploadedUrls, ...manualUrls])).join(", ");

      const payload = {
        ...form,
        photoUrls: mergedPhotoUrls,
        cost: String(Math.round((parseFloat(form.cost) || 0) * 100)),
      };

      const res = await addDamageRecord(vehicleId, payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }

      setSuccess(true);
      setSelectedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setForm({
        date: new Date().toISOString().slice(0, 10),
        odometer: "",
        cost: "",
        provider: "",
        notes: "",
        photoUrls: "",
      });
      router.refresh();
    });
  }

  if (!canWrite) {
    return (
      <p className="text-sm text-stone">
        Read-only access. Ask a manager to record vehicle damage.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-xs leading-relaxed text-stone">
        Upload damage photos directly from your device or paste photo URLs. Entries appear in Service History and write an audit log.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">Incident date *</span>
          <DatePicker
            ariaLabel="Damage incident date"
            value={form.date}
            onChange={(v) => set("date", v)}
            placeholder="Select date"
          />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Odometer (km) *</span>
          <input
            type="number"
            value={form.odometer}
            onChange={(e) => set("odometer", e.target.value)}
            required
            placeholder={`Last recorded: ${currentOdometer.toLocaleString()} km`}
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Repair / damage cost (NZD)</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={form.cost}
            onChange={(e) => set("cost", e.target.value)}
            placeholder="e.g. 150.00"
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-stone">Repairer / assessor</span>
          <input
            type="text"
            value={form.provider}
            onChange={(e) => set("provider", e.target.value)}
            placeholder="Optional workshop name"
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-medium text-stone">Damage details *</span>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            required
            maxLength={1000}
            placeholder="e.g. Scratched rear bumper and dented left door"
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <div className="sm:col-span-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">
              Upload photos (JPG, PNG, WebP, GIF &middot; max 8 MB each)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFileChange}
              className="block w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2 text-xs text-ink file:mr-3 file:rounded-full file:border-0 file:bg-rust file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-rust-dark"
            />
          </label>
          {selectedFiles.length > 0 && (
            <p className="mt-1.5 text-[11px] font-medium text-ink">
              Selected {selectedFiles.length} file{selectedFiles.length === 1 ? "" : "s"}:{" "}
              <span className="text-stone">
                {selectedFiles.map((f) => f.name).join(", ")}
              </span>
            </p>
          )}
        </div>
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-medium text-stone">
            Additional photo URLs (optional, comma or line separated)
          </span>
          <textarea
            rows={2}
            value={form.photoUrls}
            onChange={(e) => set("photoUrls", e.target.value)}
            placeholder="https://.../damage-1.jpg, https://.../damage-2.jpg"
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          Damage record and photos saved.
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !canSubmit}
        className="rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
      >
        {uploading ? "Uploading photos…" : pending ? "Saving…" : "Record damage"}
      </button>
    </form>
  );
}
