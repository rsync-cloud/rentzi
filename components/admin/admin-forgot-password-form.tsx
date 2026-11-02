"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { requestAdminPasswordReset } from "@/app/(admin)/admin/login/forgot-actions";

export function AdminForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await requestAdminPasswordReset(email);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setStatus("sent");
    });
  }

  if (status === "sent") {
    return (
      <div className="rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow text-success">EMAIL SENT</p>
        <h2 className="mt-2 text-lg text-ink">Check your inbox</h2>
        <p className="mt-2 text-sm text-stone">
          If <strong className="text-ink">{email}</strong> is a registered staff
          account, we&apos;ve sent a password reset link. The link expires in 1 hour.
        </p>
        <p className="mt-4 text-sm text-stone">
          Didn&apos;t receive it? Check your spam folder, or{" "}
          <button
            type="button"
            onClick={() => {
              setStatus("idle");
              setEmail("");
            }}
            className="text-rust hover:underline"
          >
            try a different email
          </button>
          .
        </p>
        <p className="mt-6 text-center text-xs">
          <Link href="/admin/login" className="text-stone hover:text-rust hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-sm border border-fog bg-white p-6">
      <label htmlFor="email" className="mb-1 block text-xs font-medium text-stone">
        Email <span className="text-rust">*</span>
      </label>
      <input
        id="email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
        disabled={pending}
        className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
      />
      <p className="mt-2 text-[11px] text-stone">
        We&apos;ll send a reset link if the email belongs to a staff account.
      </p>

      {error && (
        <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 w-full rounded-sm bg-rust px-4 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Sending..." : "Send reset link"}
      </button>

      <p className="mt-6 text-center text-xs">
        <Link href="/admin/login" className="text-stone hover:text-rust hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}