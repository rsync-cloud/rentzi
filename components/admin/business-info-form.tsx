"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveBusinessInfoAction } from "@/app/(admin)/admin/(shell)/settings/actions";

type Initial = {
  name: string;
  gstNumber: string;
  email: string;
  phone: string;
  ownerEmail: string;
  gstRatePercent: number;
};

export function BusinessInfoForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [snapshot] = useState<Initial>(() => structuredClone(initial));
  const [name, setName] = useState(initial.name);
  const [gstNumber, setGstNumber] = useState(initial.gstNumber);
  const [email, setEmail] = useState(initial.email);
  const [phone, setPhone] = useState(initial.phone);
  const [ownerEmail, setOwnerEmail] = useState(initial.ownerEmail);
  const [gstRatePercent, setGstRatePercent] = useState(initial.gstRatePercent);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const changes = useMemo(() => {
    const out: Array<{ label: string; before: string; after: string }> = [];
    const pushIf = (label: string, beforeVal: string | number, afterVal: string | number) => {
      if (String(beforeVal) !== String(afterVal)) {
        out.push({
          label,
          before: String(beforeVal) || "(empty)",
          after: String(afterVal) || "(empty)",
        });
      }
    };
    pushIf("Business name", snapshot.name, name);
    pushIf("GST number", snapshot.gstNumber, gstNumber);
    pushIf("GST rate", `${snapshot.gstRatePercent}%`, `${gstRatePercent}%`);
    pushIf("Contact email", snapshot.email, email);
    pushIf("Contact phone", snapshot.phone, phone);
    pushIf("Owner notification email", snapshot.ownerEmail, ownerEmail);
    return out;
  }, [snapshot, name, gstNumber, gstRatePercent, email, phone, ownerEmail]);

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
        const res = await saveBusinessInfoAction({
          name,
          gstNumber,
          email,
          phone,
          ownerEmail,
          gstRate: gstRatePercent / 100,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(true);
        router.refresh();
      } catch {
        setError("Failed to save business details. Please reload and try again.");
      }
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-2xl border border-[#0B3048]/15 bg-[#FAFBFD] p-5">
        <p className="eyebrow">BUSINESS INFO</p>
        <p className="text-xs text-stone">
          Shown on receipts, invoices, cancellation emails, and used for staff notifications.
        </p>

        <div className="rounded-xl border border-[#0B3048]/15 bg-white p-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">Business name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setSuccess(false);
                setName(e.target.value);
              }}
              maxLength={120}
              placeholder="Rentzi Limited"
              className="w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone">GST number</label>
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => {
                  setSuccess(false);
                  setGstNumber(e.target.value);
                }}
                maxLength={40}
                placeholder="123-456-789"
                className="w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink price-mono"
              />
              <p className="mt-1 text-[11px] text-stone">Shown in receipt and invoice footers.</p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone">GST rate (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                step={0.1}
                value={gstRatePercent}
                onChange={(e) => {
                  setSuccess(false);
                  setGstRatePercent(parseFloat(e.target.value) || 0);
                }}
                className="w-full max-w-36 rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink price-mono"
              />
              <p className="mt-1 text-[11px] text-stone">NZ standard is 15%.</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone">Contact email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setSuccess(false);
                  setEmail(e.target.value);
                }}
                maxLength={254}
                placeholder="hello@rentzi.co.nz"
                className="w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink"
              />
              <p className="mt-1 text-[11px] text-stone">Displayed publicly on the contact page.</p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone">Contact phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setSuccess(false);
                  setPhone(e.target.value);
                }}
                maxLength={20}
                placeholder="09 555 0100"
                className="w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink price-mono"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">
              Owner notification email
            </label>
            <input
              type="email"
              value={ownerEmail}
              onChange={(e) => {
                setSuccess(false);
                setOwnerEmail(e.target.value);
              }}
              maxLength={254}
              placeholder="owner@rentzi.co.nz"
              className="w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink"
            />
            <p className="mt-1 text-[11px] text-stone">
              Staff email notifications go here. Leave empty to disable.
            </p>
          </div>
        </div>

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
          Save business details ({changes.length})?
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
