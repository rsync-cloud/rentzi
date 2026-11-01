"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSmsSettingsAction } from "@/app/(admin)/admin/(shell)/settings/actions";

type Initial = {
  pickupEnabled: boolean;
  pickupHoursBefore: number;
  pickupTemplate: string;
  returnEnabled: boolean;
  returnHoursBefore: number;
  returnTemplate: string;
  isConfigured: boolean;
  testMode: boolean;
};

const VARS = [
  "name",
  "reference",
  "vehicle",
  "pickupDate",
  "pickupTime",
  "pickupLocation",
  "returnDate",
  "returnTime",
  "returnLocation",
  "phone",
];

export function SmsSettingsForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [snapshot] = useState(initial);
  const [pickupEnabled, setPickupEnabled] = useState(initial.pickupEnabled);
  const [pickupHoursBefore, setPickupHoursBefore] = useState(initial.pickupHoursBefore);
  const [pickupTemplate, setPickupTemplate] = useState(initial.pickupTemplate);
  const [returnEnabled, setReturnEnabled] = useState(initial.returnEnabled);
  const [returnHoursBefore, setReturnHoursBefore] = useState(initial.returnHoursBefore);
  const [returnTemplate, setReturnTemplate] = useState(initial.returnTemplate);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const isDirty =
    pickupEnabled !== snapshot.pickupEnabled ||
    pickupHoursBefore !== snapshot.pickupHoursBefore ||
    pickupTemplate !== snapshot.pickupTemplate ||
    returnEnabled !== snapshot.returnEnabled ||
    returnHoursBefore !== snapshot.returnHoursBefore ||
    returnTemplate !== snapshot.returnTemplate;

  function openConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await saveSmsSettingsAction({
        pickupEnabled,
        pickupHoursBefore,
        pickupTemplate,
        returnEnabled,
        returnHoursBefore,
        returnTemplate,
      });
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      router.refresh();
    });
  }

  const smsCharCount = (s: string) => s.length;
  const smsSegments = (s: string) => Math.max(1, Math.ceil(s.length / 160));

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-6">
        {!initial.isConfigured && (
          <p className="rounded-sm border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
            Twilio is not configured. SMS will be logged to the server console instead of sent.
            Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER to enable real sending.
          </p>
        )}
        {initial.isConfigured && initial.testMode && (
          <p className="rounded-sm border border-info/40 bg-info/10 px-3 py-2 text-sm text-info">
            Twilio is configured but TWILIO_TEST_MODE=true. Messages are logged, not sent.
            Set TWILIO_TEST_MODE=false (or remove it) to send for real.
          </p>
        )}

        <section className="rounded-sm border border-fog bg-white p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">PICKUP REMINDER</p>
              <p className="mt-1 text-xs text-stone">
                SMS the customer before they collect the vehicle.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={pickupEnabled}
                onChange={(e) => setPickupEnabled(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone">
              Send this many hours before pickup
            </label>
            <input
              type="number"
              min={1}
              max={72}
              value={pickupHoursBefore}
              onChange={(e) => setPickupHoursBefore(Math.max(1, parseInt(e.target.value, 10) || 24))}
              className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone">Template</label>
            <textarea
              value={pickupTemplate}
              onChange={(e) => setPickupTemplate(e.target.value)}
              rows={3}
              maxLength={320}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm font-mono"
            />
            <div className="mt-1 flex justify-between text-[11px] text-stone">
              <span>{smsCharCount(pickupTemplate)} chars ({smsSegments(pickupTemplate)} SMS)</span>
              <span>Variables: {"{name} {reference} {vehicle} {pickupDate} {pickupTime} {pickupLocation} {phone}"}</span>
            </div>
          </div>
        </section>

        <section className="rounded-sm border border-fog bg-white p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">RETURN REMINDER</p>
              <p className="mt-1 text-xs text-stone">
                SMS the customer before their return is due.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={returnEnabled}
                onChange={(e) => setReturnEnabled(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone">
              Send this many hours before return
            </label>
            <input
              type="number"
              min={1}
              max={72}
              value={returnHoursBefore}
              onChange={(e) => setReturnHoursBefore(Math.max(1, parseInt(e.target.value, 10) || 4))}
              className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
            <p className="mt-1 text-[11px] text-stone">
              Tip: for multi-day rentals, 24 works well (heads-up the day before). For same-day rentals, use 1-2.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone">Template</label>
            <textarea
              value={returnTemplate}
              onChange={(e) => setReturnTemplate(e.target.value)}
              rows={3}
              maxLength={320}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm font-mono"
            />
            <div className="mt-1 flex justify-between text-[11px] text-stone">
              <span>{smsCharCount(returnTemplate)} chars ({smsSegments(returnTemplate)} SMS)</span>
              <span>Variables: {"{name} {reference} {vehicle} {returnDate} {returnTime} {returnLocation} {phone}"}</span>
            </div>
          </div>
        </section>

        <p className="rounded-sm border border-fog bg-bone px-3 py-2 text-xs text-stone">
          SMS only goes to registered customers who have opted in (smsOptIn=true on their profile).
          Guest bookings receive emails only.
        </p>

        {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
        {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}

        <p className="text-xs text-stone">{!isDirty ? "No changes to save" : "Unsaved changes"}</p>

        <button
          type="submit"
          disabled={pending || !isDirty}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </form>

      <dialog ref={dialogRef} className="m-auto w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl backdrop:bg-ink/50">
        <h2 className="text-lg text-ink">Confirm SMS settings</h2>
        <ul className="mt-2 space-y-1 text-xs text-stone">
          <li>- Pickup: <span className="price-mono text-ink">{pickupEnabled ? `${pickupHoursBefore}h before` : "off"}</span></li>
          <li>- Return: <span className="price-mono text-ink">{returnEnabled ? `${returnHoursBefore}h before` : "off"}</span></li>
        </ul>
        <p className="mt-3 text-xs text-stone">
          Applies to all future bookings. Existing bookings with a pending reminder will use the new settings on the next cron run.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => dialogRef.current?.close()} className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
            Cancel
          </button>
          <button onClick={commit} disabled={pending} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
            {pending ? "Saving…" : "Yes, save"}
          </button>
        </div>
      </dialog>
    </>
  );
}

// Export VARS for other files if needed
export const SMS_FORM_VARS = VARS;
