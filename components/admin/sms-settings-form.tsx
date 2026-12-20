"use client";

import { useMemo, useRef, useState, useTransition } from "react";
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
  const [snapshot] = useState<Initial>(() => structuredClone(initial));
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

  const changes = useMemo(() => {
    const out: Array<{ label: string; before: string; after: string }> = [];
    if (snapshot.pickupEnabled !== pickupEnabled) {
      out.push({
        label: "Pickup reminder",
        before: snapshot.pickupEnabled ? "Enabled" : "Disabled",
        after: pickupEnabled ? "Enabled" : "Disabled",
      });
    }
    if (snapshot.pickupHoursBefore !== pickupHoursBefore) {
      out.push({
        label: "Pickup lead time",
        before: `${snapshot.pickupHoursBefore}h`,
        after: `${pickupHoursBefore}h`,
      });
    }
    if (snapshot.pickupTemplate !== pickupTemplate) {
      out.push({
        label: "Pickup template",
        before: "Previous template",
        after: "Updated template",
      });
    }
    if (snapshot.returnEnabled !== returnEnabled) {
      out.push({
        label: "Return reminder",
        before: snapshot.returnEnabled ? "Enabled" : "Disabled",
        after: returnEnabled ? "Enabled" : "Disabled",
      });
    }
    if (snapshot.returnHoursBefore !== returnHoursBefore) {
      out.push({
        label: "Return lead time",
        before: `${snapshot.returnHoursBefore}h`,
        after: `${returnHoursBefore}h`,
      });
    }
    if (snapshot.returnTemplate !== returnTemplate) {
      out.push({
        label: "Return template",
        before: "Previous template",
        after: "Updated template",
      });
    }
    return out;
  }, [
    snapshot,
    pickupEnabled,
    pickupHoursBefore,
    pickupTemplate,
    returnEnabled,
    returnHoursBefore,
    returnTemplate,
  ]);

  const isDirty = changes.length > 0;

  function openConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!isDirty) return;
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        const res = await saveSmsSettingsAction({
          pickupEnabled,
          pickupHoursBefore,
          pickupTemplate,
          returnEnabled,
          returnHoursBefore,
          returnTemplate,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(true);
        router.refresh();
      } catch {
        setError("Failed to save SMS settings. Please reload and try again.");
      }
    });
  }

  const smsCharCount = (s: string) => s.length;
  const smsSegments = (s: string) => Math.max(1, Math.ceil(s.length / 160));

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-6">
        {!initial.isConfigured && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
            Twilio is not configured. SMS will be logged to the server console instead of sent.
          </p>
        )}
        {initial.isConfigured && initial.testMode && (
          <p className="rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-950">
            Twilio is configured with TWILIO_TEST_MODE=true. Messages are logged, not sent.
          </p>
        )}

        <section className="rounded-2xl border border-[#0B3048]/15 bg-[#FAFBFD] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">PICKUP REMINDER</p>
              <p className="mt-1 text-xs text-stone">
                SMS the customer before they collect the vehicle.
              </p>
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] px-3.5 py-2.5 text-xs font-bold text-[#0B3048] transition-colors hover:border-[#0B3048]/35"><input
                type="checkbox"
                checked={pickupEnabled}
                onChange={(e) => {
                  setSuccess(false);
                  setPickupEnabled(e.target.checked);
                }}
                className="h-4 w-4 rounded-sm border border-[#0B3048]/15"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">
              Send this many hours before pickup
            </label>
            <input
              type="number"
              min={1}
              max={72}
              value={pickupHoursBefore}
              onChange={(e) => {
                setSuccess(false);
                setPickupHoursBefore(Math.max(1, parseInt(e.target.value, 10) || 24));
              }}
              className="w-36 rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink price-mono"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">Template</label>
            <textarea
              value={pickupTemplate}
              onChange={(e) => {
                setSuccess(false);
                setPickupTemplate(e.target.value);
              }}
              rows={3}
              maxLength={320}
              className="w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink font-mono"
            />
            <div className="mt-1 flex flex-wrap justify-between gap-2 text-[11px] text-stone">
              <span>
                {smsCharCount(pickupTemplate)} chars ({smsSegments(pickupTemplate)} SMS)
              </span>
              <span>
                Variables: {"{name} {reference} {vehicle} {pickupDate} {pickupTime} {pickupLocation} {phone}"}
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#0B3048]/15 bg-[#FAFBFD] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">RETURN REMINDER</p>
              <p className="mt-1 text-xs text-stone">
                SMS the customer before their return is due.
              </p>
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] px-3.5 py-2.5 text-xs font-bold text-[#0B3048] transition-colors hover:border-[#0B3048]/35"><input
                type="checkbox"
                checked={returnEnabled}
                onChange={(e) => {
                  setSuccess(false);
                  setReturnEnabled(e.target.checked);
                }}
                className="h-4 w-4 rounded-sm border border-[#0B3048]/15"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">
              Send this many hours before return
            </label>
            <input
              type="number"
              min={1}
              max={72}
              value={returnHoursBefore}
              onChange={(e) => {
                setSuccess(false);
                setReturnHoursBefore(Math.max(1, parseInt(e.target.value, 10) || 4));
              }}
              className="w-36 rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink price-mono"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">Template</label>
            <textarea
              value={returnTemplate}
              onChange={(e) => {
                setSuccess(false);
                setReturnTemplate(e.target.value);
              }}
              rows={3}
              maxLength={320}
              className="w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink font-mono"
            />
            <div className="mt-1 flex flex-wrap justify-between gap-2 text-[11px] text-stone">
              <span>
                {smsCharCount(returnTemplate)} chars ({smsSegments(returnTemplate)} SMS)
              </span>
              <span>
                Variables: {"{name} {reference} {vehicle} {returnDate} {returnTime} {returnLocation} {phone}"}
              </span>
            </div>
          </div>
        </section>

        {error && (
          <p className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950">
            {error}
          </p>
        )}
        {success && (
          <p className="rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-950">
            Saved. Changes are live.
          </p>
        )}

        <div className="flex items-center justify-between gap-4 border-t border-[#0B3048]/15 pt-4">
          <p className="text-xs text-stone">
            {isDirty
              ? `${changes.length} change${changes.length === 1 ? "" : "s"} pending`
              : ""}
          </p>
          <button
            type="submit"
            disabled={pending || !isDirty}
            className="rounded-xl bg-[#B9F12F] px-5 py-2.5 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] hover:bg-[#C7F64B] transition-colors hover:bg-[#0B3048]-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>

      <dialog
        ref={dialogRef}
        className="m-auto w-full max-w-lg rounded-2xl border border-[#0B3048]/15 bg-white p-6 shadow-xl backdrop:bg-ink/50"
      >
        <p className="eyebrow text-[#0B3048]">CONFIRM CHANGES</p>
        <h2 className="mt-1 font-display text-lg font-semibold text-ink">
          Save SMS settings ({changes.length})?
        </h2>
        <ul className="mt-3 divide-y divide-fog/70 rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] px-3 text-xs">
          {changes.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-2 py-2">
              <span className="font-medium text-ink">{c.label}</span>
              <span className="price-mono text-stone">
                {c.before} &rarr; <strong className="text-ink">{c.after}</strong>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-xl border border-[#0B3048]/15 bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={commit}
            disabled={pending}
            className="rounded-xl bg-[#B9F12F] px-5 py-2 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] hover:bg-[#C7F64B] hover:bg-[#0B3048]-dark disabled:opacity-60"
          >
            {pending ? "Saving..." : "Yes, apply changes"}
          </button>
        </div>
      </dialog>
    </>
  );
}

export const SMS_FORM_VARS = VARS;
