"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  markBookingHired,
  markBookingReturned,
  requestInspectionPhotoUploadUrls,
} from "@/app/(admin)/admin/(shell)/bookings/actions";
import {
  FUEL_LEVELS,
  fuelDropPercent,
  formatFuelLevelWithPercent,
  fuelLevelIndex,
  hoursLate,
  normalizeFuelLevel,
  suggestedLateDays,
  type FuelLevel,
} from "@/lib/booking-inspection";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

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

const FUEL_DROPDOWN_OPTIONS: readonly DropdownOption[] = FUEL_LEVELS.map((lvl) => ({
  value: lvl,
  label: formatFuelLevelWithPercent(lvl),
}));

export function InspectionModal({
  mode,
  bookingId,
  reference,
  vehicleName,
  vehicleRego,
  currentVehicleOdometer,
  pickupOdometer,
  pickupFuelLevel,
  returnDateIso,
  onClose,
}: Props) {
  const router = useRouter();
  const defaultOdometer =
    mode === "pickup"
      ? String(currentVehicleOdometer)
      : String(Math.max(currentVehicleOdometer, pickupOdometer ?? 0));
  const normalizedPickupFuel = normalizeFuelLevel(pickupFuelLevel);
  const defaultFuel: FuelLevel =
    mode === "pickup"
      ? "Full"
      : (normalizedPickupFuel ?? "Full");

  const [odometer, setOdometer] = useState(defaultOdometer);
  const [fuelLevel, setFuelLevel] = useState<FuelLevel>(defaultFuel);
  const [actualTimestamp, setActualTimestamp] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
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
      ? Math.max(0, hoursLate(new Date(returnDateIso), actualTimestamp ? new Date(actualTimestamp) : new Date()))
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
        notes: [actualTimestamp ? `[Actual ${mode === "pickup" ? "pickup" : "return"}: ${actualTimestamp.replace("T", " ")}]` : "", notes.trim()].filter(Boolean).join(" ") || undefined,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-lg overflow-y-auto rounded-3xl border border-fog bg-white p-6 shadow-2xl"
        style={{ maxHeight: "90vh" }}
      >
        <div className="mb-4 border-b border-fog pb-3">
          <p className="eyebrow text-rust">{mode === "pickup" ? "CHECK-IN" : "CHECK-OUT"}</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-xs text-stone">
            {reference} &middot; {vehicleName} ({vehicleRego})
          </p>
        </div>

        {mode === "return" && pickupOdometer == null && (
          <div className="mb-3 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
            Pickup odometer was not recorded — no km-driven calculation available.
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">
              Odometer reading (km) <span className="text-rust">*</span>
            </label>
            <input
              type="number"
              min={minOdometer}
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono text-ink focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
            <p className="mt-1 text-[11px] text-stone">
              Must be at least {minOdometer.toLocaleString()} km
              {mode === "return" && pickupOdometer != null && " (pickup reading)"}
            </p>
            {mode === "return" && kmDriven != null && (
              <p className="mt-1 text-[11px] font-medium text-emerald-800">
                Distance driven: <strong>{kmDriven.toLocaleString()} km</strong>
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">
              Fuel level (8 sections) <span className="text-rust">*</span>
            </label>
            <CustomDropdown
              ariaLabel="Fuel level"
              value={fuelLevel}
              options={FUEL_DROPDOWN_OPTIONS}
              onChange={(val) => setFuelLevel(val as FuelLevel)}
            />
            {mode === "return" && pickupFuelLevel && (
              <p className="mt-1.5 text-[11px] text-stone">
                Pickup fuel level:{" "}
                <strong className="text-ink">{formatFuelLevelWithPercent(normalizedPickupFuel ?? pickupFuelLevel)}</strong>
                {normalizedPickupFuel == null && (
                  <span className="ml-2 font-semibold text-rose-800">
                    &middot; Unrecognized fuel value in record
                  </span>
                )}
                {normalizedPickupFuel != null && fuelDrop > 0 && (
                  <span className="ml-2 font-semibold text-amber-900">
                    &middot; {fuelDrop}% lower (may require refuelling charge)
                  </span>
                )}
                {normalizedPickupFuel != null &&
                  fuelDrop === 0 &&
                  fuelLevelIndex(fuelLevel) === fuelLevelIndex(normalizedPickupFuel) && (
                    <span className="ml-2 font-semibold text-emerald-800">
                      &middot; Matches pickup level
                    </span>
                  )}
                {normalizedPickupFuel != null &&
                  fuelDrop === 0 &&
                  fuelLevelIndex(fuelLevel) > fuelLevelIndex(normalizedPickupFuel) && (
                    <span className="ml-2 font-semibold text-emerald-800">
                      &middot; Higher than pickup level
                    </span>
                  )}
              </p>
            )}
          </div>

          {mode === "return" && hoursPastDue > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs">
              <p className="font-medium text-amber-950">
                Returned <strong>{Math.round(hoursPastDue)} hour{Math.round(hoursPastDue) === 1 ? "" : "s"}</strong> past scheduled return.
              </p>
              {lateDays > 0 ? (
                <p className="mt-1 text-stone">
                  Suggested late-fee: <strong>{lateDays} &times; daily rate</strong>. Issue via &ldquo;Issue refund&rdquo; on the booking if charging.
                </p>
              ) : (
                <p className="mt-1 text-stone">Within 1-hour grace period — no fee suggested.</p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">
              Damage photos <span className="text-stone/70">(optional, max 8)</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {photoPreviews.map((p) => (
                <div
                  key={p.path}
                  className="relative aspect-square overflow-hidden rounded-xl border border-fog bg-bone"
                >
                  {p.signedReadUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.signedReadUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-stone">
                      Uploaded
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removePhoto(p.path)}
                    className="absolute right-1 top-1 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                  >
                    &times;
                  </button>
                </div>
              ))}
              {photoPaths.length < 8 && (
                <label className="flex aspect-square cursor-pointer items-center justify-center rounded-xl border border-dashed border-fog text-xs font-semibold text-stone transition-colors hover:border-stone hover:text-ink">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => e.target.files && handleFiles(e.target.files)}
                    disabled={uploading}
                  />
                  {uploading ? "..." : "+"}
                </label>
              )}
            </div>
          </div>

          <div>
            <div className="space-y-1">
            <label className="block text-xs font-medium text-ink">
              Actual {mode === "pickup" ? "pickup" : "return"} date &amp; time <span className="font-normal text-stone">(internal audit)</span>
            </label>
            <input
              type="datetime-local"
              value={actualTimestamp}
              onChange={(e) => setActualTimestamp(e.target.value)}
              className="h-9 w-full rounded-xl border border-fog bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </div>
          <label className="mb-1.5 block text-xs font-semibold text-stone">
              Notes <span className="text-stone/70">(optional)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="e.g. small scratch on rear bumper"
              className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-950"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink hover:bg-white disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="rounded-full bg-rust px-5 py-2 text-xs font-semibold text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Saving..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
