"use client";

import { useRef, useState, useTransition } from "react";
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
  const [snapshot] = useState(initial);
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

  const isDirty =
    name !== snapshot.name ||
    gstNumber !== snapshot.gstNumber ||
    email !== snapshot.email ||
    phone !== snapshot.phone ||
    ownerEmail !== snapshot.ownerEmail ||
    gstRatePercent !== snapshot.gstRatePercent;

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
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow">BUSINESS INFO</p>
        <p className="text-xs text-stone">
          Shown on receipts, invoices, cancellation emails, and used for staff notifications.
        </p>

        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Business name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            placeholder="FernDrive Limited"
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">GST number</label>
            <input
              type="text"
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value)}
              maxLength={40}
              placeholder="123-456-789"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
            <p className="mt-1 text-[11px] text-stone">Shown in receipt and invoice footers.</p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">GST rate (%)</label>
            <input
              type="number"
              min={0}
              max={50}
              step={0.1}
              value={gstRatePercent}
              onChange={(e) => setGstRatePercent(parseFloat(e.target.value) || 0)}
              className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
            <p className="mt-1 text-[11px] text-stone">
              NZ standard is 15%. Prices are stored GST-inclusive; this is only used to
              calculate the GST component shown on receipts.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">Contact email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              placeholder="hello@ferndrive.co.nz"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
            <p className="mt-1 text-[11px] text-stone">Displayed publicly on the contact page.</p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">Contact phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={20}
              placeholder="09 555 0100"
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Owner notification email</label>
          <input
            type="email"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            maxLength={254}
            placeholder="owner@ferndrive.co.nz"
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
          <p className="mt-1 text-[11px] text-stone">
            Staff email notifications (new inquiry, new booking, contact message) go here.
            Leave empty to disable email notifications.
          </p>
        </div>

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
        <h2 className="text-lg text-ink">Confirm business details</h2>
        <ul className="mt-2 space-y-1 text-xs text-stone">
          <li>- Name: <span className="price-mono text-ink">{name || "(empty)"}</span></li>
          <li>- GST number: <span className="price-mono text-ink">{gstNumber || "(empty)"}</span></li>
          <li>- GST rate: <span className="price-mono text-ink">{gstRatePercent}%</span></li>
          <li>- Contact email: <span className="price-mono text-ink">{email || "(empty)"}</span></li>
          <li>- Contact phone: <span className="price-mono text-ink">{phone || "(empty)"}</span></li>
          <li>- Owner email: <span className="price-mono text-ink">{ownerEmail || "(empty)"}</span></li>
        </ul>
        <p className="mt-3 text-xs text-stone">
          Applies to all new bookings immediately. Existing receipts may show old values.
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
