"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  markBookingHired,
  markBookingReturned,
  requestInspectionPhotoUploadUrls,
} from "@/app/(admin)/admin/(shell)/bookings/actions";
import { FUEL_LEVELS, fuelDropPercent, hoursLate, suggestedLateDays, type FuelLevel } from "@/lib/booking-inspection";

type Props = {
  mode: "pickup" | "return";
  bookingId: string;
  reference: string;
  vehicleName: string;
  vehicleRego: string;
  currentVehicleOdometer: number;
  pickupOdometer: number | null;
  pickupFuelLevel: string | null;
  pickupDateIso: string;
  returnDateIso: string;
  onClose: () => void;
};

export function InspectionModal({
  mode,
  bookingId,
  reference,
  vehicleName,
  vehicleRego,
  currentVehicleOdometer,
  pickupOdometer,
  pickupFuelLevel,
  pickupDateIso,
  returnDateIso,
  onClose,
}: Props) {
  const router = useRouter();
  const defaultOdometer =
    mode === "pickup"
      ? String(currentVehicleOdometer)
      : String(Math.max(currentVehicleOdometer, pickupOdometer ?? 0));
  const defaultFuel: FuelLevel =
    mode === "pickup"
      ? "Full"
      : ((pickupFuelLevel as FuelLevel | null) ?? "Full");

  const [odometer, setOdometer] = useState(defaultOdometer);
  const [fuelLevel, setFuelLevel] = useState<FuelLevel>(defaultFuel);
  const [notes, setNotes] = useState("");
  const [photoPaths, setPhotoPaths] = useState<string[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<{ path: string; signedReadUrl: string | null }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const odometerNum = parseInt(odometer, 10);
  const minOdometer = mode === "pickup" ? currentVehicleOdometer : (pickupOdometer ?? 0);
  const odometerValid = !isNaN(odometerNum) && odometerNum >= minOdometer;
  const canSubmit = odometerValid && !uploading && !pending;

  // Return-mode calculations
  const kmDriven =
    mode === "return" && pickupOdometer != null && odometerValid
      ? odometerNum - pickupOdometer
      : null;
  const fuelDrop =
    mode === "return" && pickupFuelLevel
      ? fuelDropPercent(pickupFuelLevel, fuelLevel)
      : 0;
  const hoursPastDue =
    mode === "return"
      ? Math.max(0, hoursLate(new Date(returnDateIso), new Date()))
      : 0;
  const lateDays = suggestedLateDays(hoursPastDue);

  async function handleFiles(files: FileList) {
    setError(null);
    if (photoPaths.length + files.length > 8) {
      setError("Max 8 photos");
      return;
    }
    setUploading(true);
    try {
      const arr = Array.from(files);
      const res = await requestInspectionPhotoUploadUrls(
        bookingId,
        mode,
        arr.map((f) => ({ name: f.name, size: f.size, type: f.type })),
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      await Promise.all(
        arr.map((file, i) =>
          fetch(res.urls[i].signedUrl, {
            method: "PUT",
            body: file,
            headers: { "content-type": file.type },
          }).then((r) => {
            if (!r.ok) throw new Error(`Upload failed: ${file.name}`);
          }),
        ),
      );
      setPhotoPaths((prev) => [...prev, ...res.urls.map((u) => u.path)]);
      setPhotoPreviews((prev) => [
        ...prev,
        ...res.urls.map((u) => ({ path: u.path, signedReadUrl: u.signedReadUrl })),
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function removePhoto(path: string) {
    setPhotoPaths((p) => p.filter((x) => x !== path));
    setPhotoPreviews((p) => p.filter((x) => x.path !== path));
  }

  function submit() {
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      const payload = {
        bookingId,
        odometer: odometerNum,
        fuelLevel,
        notes: notes.trim() || undefined,
        photoPaths,
      };
      const res =
        mode === "pickup"
          ? await markBookingHired(payload)
          : await markBookingReturned(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onClose();
      router.refresh();
    });
  }

  const title = mode === "pickup" ? "Check-in inspection" : "Check-out inspection";
  const confirmLabel = mode === "pickup" ? "Confirm check-in" : "Confirm check-out";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
      <div className="w-full max-w-lg overflow-y-auto rounded-sm border border-fog bg-white p-6 shadow-xl" style={{ maxHeight: "90vh" }}>
        <div className="mb-4">
          <p className="eyebrow">{mode === "pickup" ? "CHECK-IN" : "CHECK-OUT"}</p>
          <h2 className="mt-1 font-display text-lg font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-xs text-stone">
            {reference} · {vehicleName} ({vehicleRego})
          </p>
        </div>

        {mode === "return" && pickupOdometer == null && (
          <div className="mb-3 rounded-sm border border-warning/40 bg-warning/5 px-3 py-2 text-xs text-warning">
            Pickup odometer was not recorded - no km-driven calculation available.
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">
              Odometer reading (km) <span className="text-rust">*</span>
            </label>
            <input
              type="number"
              min={minOdometer}
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
            <p className="mt-1 text-[11px] text-stone">
              Must be ≥ {minOdometer.toLocaleString()} km
              {mode === "return" && pickupOdometer != null && ` (pickup reading)`}
            </p>
            {mode === "return" && kmDriven != null && (
              <p className="mt-1 text-[11px] text-success">
                Distance driven: <strong>{kmDriven.toLocaleString()} km</strong>
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone">
              Fuel level <span className="text-rust">*</span>
            </label>
            <select
              value={fuelLevel}
              onChange={(e) => setFuelLevel(e.target.value as FuelLevel)}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            >
              {FUEL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>{lvl}</option>
              ))}
            </select>
            {mode === "return" && pickupFuelLevel && (
              <p className="mt-1 text-[11px] text-stone">
                Pickup fuel level: {pickupFuelLevel}
                {fuelDrop > 0 && (
                  <span className="ml-2 text-warning">
                    · {fuelDrop}% lower (may require refuelling charge)
                  </span>
                )}
              </p>
            )}
          </div>

          {mode === "return" && hoursPastDue > 0 && (
            <div className="rounded-sm border border-warning/40 bg-warning/5 px-3 py-2 text-xs">
              <p className="text-warning">
                Returned <strong>{Math.round(hoursPastDue)} hour{Math.round(hoursPastDue) === 1 ? "" : "s"}</strong> past scheduled return.
              </p>
              {lateDays > 0 ? (
                <p className="mt-1 text-stone">
                  Suggested late-fee: <strong>{lateDays} × daily rate</strong>. Issue via &quot;Issue refund&quot; on the booking if charging.
                </p>
              ) : (
                <p className="mt-1 text-stone">Within 1-hour grace period - no fee suggested.</p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-stone">
              Damage photos <span className="text-stone/60">(optional, max 8)</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {photoPreviews.map((p) => (
                <div key={p.path} className="relative aspect-square overflow-hidden rounded-sm border border-fog bg-bone">
                  {p.signedReadUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.signedReadUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-stone">
                      ✓ uploaded
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removePhoto(p.path)}
                    className="absolute right-1 top-1 rounded-sm bg-error px-1.5 py-0.5 text-[10px] font-medium text-white"
                  >
                    ×
                  </button>
                </div>
              ))}
              {photoPaths.length < 8 && (
                <label className="flex aspect-square cursor-pointer items-center justify-center rounded-sm border border-dashed border-fog text-xs text-stone hover:border-stone">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => e.target.files && handleFiles(e.target.files)}
                    disabled={uploading}
                  />
                  {uploading ? "…" : "+"}
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone">
              Notes <span className="text-stone/60">(optional)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="e.g. small scratch on rear bumper"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Saving…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
