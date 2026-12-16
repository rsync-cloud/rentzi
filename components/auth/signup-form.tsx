"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { PasswordField } from "./password-field";
import { newPasswordSchema, scoreStrength } from "@/lib/validations/password";

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function SignupForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/account/welcome";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  function clearField(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const nextMap = { ...prev };
      delete nextMap[key];
      return nextMap;
    });
    setServerError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setServerError(null);

    const errs: Record<string, string> = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) errs.email = "Email is required.";
    else if (!isValidEmail(trimmedEmail)) errs.email = "Enter a valid email address.";

    if (!password) {
      errs.password = "Password is required.";
    } else {
      const parsed = newPasswordSchema.safeParse(password);
      if (!parsed.success) {
        errs.password = parsed.error.issues[0]?.message ?? "Password does not meet requirements.";
      } else if (scoreStrength(password).score < 2) {
        errs.password = "Choose a stronger password (mix letters, numbers, or symbols).";
      }
    }

    if (!confirm) errs.confirm = "Please confirm your password.";
    else if (password && password !== confirm) errs.confirm = "Passwords do not match.";

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setPending(true);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: trimmedEmail, password, next }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      requiresVerification?: boolean;
      email?: string;
    };
    setPending(false);
    if (!res.ok) {
      setServerError(data.error ?? "Account creation failed.");
      return;
    }
    setSentTo(data.email ?? trimmedEmail);
  }

  if (sentTo) {
    return (
      <div className="rounded-xl border border-success/40 bg-success/5 p-4 text-sm space-y-2">
        <p className="font-semibold text-success">Verify your email to finish sign-up</p>
        <p className="text-stone">
          We sent a verification link to <strong>{sentTo}</strong>. Click the link in your email to verify your account and sign in.
        </p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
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
            clearField("email");
          }}
          placeholder="name@example.com"
          autoComplete="email"
          className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
        />
        {fieldErrors.email && <p role="alert" className="mt-1 text-xs font-medium text-error">{fieldErrors.email}</p>}
      </div>

      <div>
        <PasswordField
          id="password"
          name="password"
          label="Password"
          value={password}
          onChange={(v) => {
            setPassword(v);
            clearField("password");
          }}
        />
        {fieldErrors.password && <p role="alert" className="mt-1 text-xs font-medium text-error">{fieldErrors.password}</p>}
      </div>

      <div>
        <PasswordField
          id="confirm"
          name="confirm"
          label="Confirm password"
          value={confirm}
          onChange={(v) => {
            setConfirm(v);
            clearField("confirm");
          }}
          showMeter={false}
          hasError={Boolean(fieldErrors.confirm)}
        />
        {fieldErrors.confirm && <p role="alert" className="mt-1 text-xs font-medium text-error">{fieldErrors.confirm}</p>}
      </div>

      {serverError && <p role="alert" className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error">{serverError}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}
