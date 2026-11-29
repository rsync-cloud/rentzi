"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PasswordField } from "./password-field";
import { newPasswordSchema, scoreStrength } from "@/lib/validations/password";

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

function SignupFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/account/welcome";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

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

    if (!trimmedEmail) {
      errs.email = "Email is required.";
    } else if (!isValidEmail(trimmedEmail)) {
      errs.email = "Enter a valid email address (e.g. name@example.com).";
    }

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

    if (!confirm) {
      errs.confirm = "Please confirm your password.";
    } else if (password && password !== confirm) {
      errs.confirm = "Passwords do not match.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      setServerError(error.message);
      setPending(false);
      return;
    }
    if (data.session) {
      router.push(next);
      router.refresh();
      return;
    }
    setSent(true);
    setPending(false);
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-success/40 bg-success/5 p-4 text-sm">
        <p className="font-semibold text-success">Check your email</p>
        <p className="mt-1 text-stone">
          We sent a verification link to <strong>{email}</strong>. Click it to finish
          creating your account.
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
          className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
            fieldErrors.email
              ? "border-error focus:border-error focus:ring-error/25"
              : "border-fog focus:border-rust focus:ring-rust/25"
          }`}
        />
        {fieldErrors.email && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.email}
          </p>
        )}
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
        {fieldErrors.password && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.password}
          </p>
        )}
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
        />
        {fieldErrors.confirm && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.confirm}
          </p>
        )}
      </div>

      {serverError && (
        <p
          role="alert"
          className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error"
        >
          {serverError}
        </p>
      )}

      <div className="rounded-xl border border-fog bg-bone/70 p-3.5">
        <p className="text-xs font-semibold text-ink">With an account you get:</p>
        <ul className="mt-1.5 space-y-1 text-xs text-stone">
          <li>- All bookings in one place</li>
          <li>- Saved driver details for faster checkout</li>
          <li>- Self-service cancellation and document upload</li>
        </ul>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Creating account..." : "Create account"}
      </button>

      <p className="text-[11px] leading-relaxed text-stone">
        By creating an account you agree to our{" "}
        <a href="/terms" className="text-rust hover:underline">
          terms
        </a>{" "}
        and{" "}
        <a href="/privacy" className="text-rust hover:underline">
          privacy policy
        </a>
        . You can also book as a guest - an account just keeps your bookings together.
      </p>
    </form>
  );
}

export function SignupForm() {
  return (
    <Suspense fallback={<div className="min-h-96" />}>
      <SignupFormInner />
    </Suspense>
  );
}
