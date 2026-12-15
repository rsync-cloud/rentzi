"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PasswordField } from "./password-field";
import { newPasswordSchema, scoreStrength } from "@/lib/validations/password";

export function ResetPasswordForm({ after = "customer" }: { after?: "customer" | "admin" }) {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const resolvedAfter = params.get("after") === "admin" ? "admin" : after;

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function clearField(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setServerError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setServerError(null);

    const errs: Record<string, string> = {};
    if (!password) errs.password = "New password is required.";
    else {
      const parsed = newPasswordSchema.safeParse(password);
      if (!parsed.success) errs.password = parsed.error.issues[0]?.message ?? "Invalid password.";
      else if (scoreStrength(password).score < 2) errs.password = "Choose a stronger password.";
    }
    if (!confirm) errs.confirm = "Please confirm your new password.";
    else if (password && password !== confirm) errs.confirm = "Passwords do not match.";

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setPending(true);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json().catch(() => ({})) as { error?: string };
    if (!res.ok) {
      setServerError(data.error ?? "Could not reset password.");
      setPending(false);
      return;
    }
    router.push(resolvedAfter === "admin" ? "/admin/login" : "/login");
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      <div>
        <PasswordField
          id="password"
          name="password"
          label="New password"
          value={password}
          onChange={(v) => {
            setPassword(v);
            clearField("password");
          }}
          hasError={Boolean(fieldErrors.password)}
        />
        {fieldErrors.password && <p role="alert" className="mt-1 text-xs font-medium text-error">{fieldErrors.password}</p>}
      </div>

      <div>
        <PasswordField
          id="confirm"
          name="confirm"
          label="Confirm new password"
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

      {serverError && (
        <div role="alert" className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error">
          <p>{serverError}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving..." : "Set new password"}
      </button>
    </form>
  );
}
