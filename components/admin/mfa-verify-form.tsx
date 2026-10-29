"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { verifyMfaAction } from "@/app/(admin)/admin/(shell)/mfa/actions";

export function MfaVerifyForm({ factorId }: { factorId: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await verifyMfaAction(factorId, code);
      if (!res.ok) { setError(res.error); return; }
      router.push("/admin");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="mfa-code" className="mb-1 block text-xs font-medium text-stone">
          Verification code <span className="text-rust">*</span>
        </label>
        <input
          id="mfa-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          minLength={6}
          pattern="[0-9]{6}"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className="price-mono w-full rounded-sm border border-fog bg-bone px-3 py-3 text-center text-2xl tracking-widest text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          required
          autoFocus
        />
      </div>
      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || code.length !== 6}
        className="w-full rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Verifying…" : "Verify"}
      </button>
    </form>
  );
}
