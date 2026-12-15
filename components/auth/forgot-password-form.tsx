"use client";

import { useState } from "react";

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function ForgotPasswordForm({ initialExpired = false }: { initialExpired?: boolean }) {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldError(null);
    setServerError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFieldError("Email is required.");
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setFieldError("Enter a valid email address.");
      return;
    }

    setPending(true);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: trimmedEmail, after: "customer" }),
    });
    const data = await res.json().catch(() => ({})) as { error?: string };
    setPending(false);
    if (!res.ok) {
      setServerError(data.error ?? "Could not send reset email.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-success/40 bg-success/5 p-4 text-sm">
        <p className="font-semibold text-success">Check your email</p>
        <p className="mt-1 text-stone">
          If <strong>{email}</strong> matches an account, we sent a reset link.
        </p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      {initialExpired && (
        <div className="rounded-xl border border-warning/40 bg-warning/5 p-3.5 text-xs text-warning">
          That reset link was already used or has expired. Request a new one below.
        </div>
      )}
      <div>
        <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-stone">
          Email <span className="text-rust">*</span>
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldError) setFieldError(null);
            if (serverError) setServerError(null);
          }}
          placeholder="name@example.com"
          autoComplete="email"
          className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
        />
        {fieldError && <p role="alert" className="mt-1 text-xs font-medium text-error">{fieldError}</p>}
      </div>
      {serverError && <p role="alert" className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error">{serverError}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}
