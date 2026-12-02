"use client";

/* eslint-disable @next/next/no-img-element */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startMfaEnrolment, confirmMfaEnrolment } from "@/app/(admin)/admin/(shell)/profile/mfa/actions";

type Phase = "idle" | "scan" | "verify";

export function MfaEnrolForm() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [factorId, setFactorId] = useState<string>("");
  const [qr, setQr] = useState<string>("");
  const [secret, setSecret] = useState<string>("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function start() {
    setError(null);
    startTransition(async () => {
      const res = await startMfaEnrolment();
      if (!res.ok) { setError(res.error); return; }
      setFactorId(res.factorId);
      setQr(res.qr);
      setSecret(res.secret);
      setPhase("scan");
    });
  }

  function confirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await confirmMfaEnrolment(factorId, code);
      if (!res.ok) { setError(res.error); return; }
      router.push("/admin/profile/mfa");
      router.refresh();
    });
  }

  if (phase === "idle") {
    return (
      <button
        type="button"
        onClick={start}
        disabled={pending}
        className="rounded-full bg-rust px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Starting..." : "Start enrolment"}
      </button>
    );
  }

  if (phase === "scan") {
    return (
      <div className="space-y-6">
        <div>
          <p className="eyebrow">STEP 1</p>
          <h2 className="mt-2 font-display text-lg font-semibold text-ink">Scan this code</h2>
          <p className="mt-1 text-sm text-stone">
            Open your authenticator app and scan the QR below.
          </p>
        </div>
        <div className="flex justify-center rounded-2xl border border-fog bg-bone p-6">
          <img
            src={qr.startsWith("data:") ? qr : `data:image/svg+xml;base64,${qr}`}
            alt="QR code for authenticator enrolment"
            className="h-56 w-56"
          />
        </div>
        <details className="text-xs text-stone">
          <summary className="cursor-pointer font-medium hover:text-ink">
            Can&rsquo;t scan? Enter this secret manually
          </summary>
          <p className="price-mono mt-2 break-all rounded-xl border border-fog bg-bone p-3 text-ink">
            {secret}
          </p>
        </details>
        <div>
          <p className="eyebrow">STEP 2</p>
          <h2 className="mt-2 font-display text-lg font-semibold text-ink">Enter the 6-digit code</h2>
        </div>
        <form onSubmit={confirm} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            pattern="[0-9]{6}"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="price-mono w-full rounded-xl border border-fog bg-bone px-3 py-3 text-center text-2xl tracking-widest text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
            required
            autoFocus
          />
          {error && (
            <p className="rounded-xl border border-rose-400 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-950">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending || code.length !== 6}
            className="w-full rounded-full bg-rust px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
          >
            {pending ? "Confirming..." : "Confirm enrolment"}
          </button>
        </form>
      </div>
    );
  }

  return null;
}
