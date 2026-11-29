"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PasswordField } from "./password-field";
import { newPasswordSchema, scoreStrength } from "@/lib/validations/password";

export function ResetPasswordForm({
  after = "customer",
}: {
  after?: "customer" | "admin";
}) {
  const router = useRouter();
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
    if (!password) {
      errs.password = "New password is required.";
    } else {
      const parsed = newPasswordSchema.safeParse(password);
      if (!parsed.success) {
        errs.password =
          parsed.error.issues[0]?.message ?? "Password does not meet requirements.";
      } else if (scoreStrength(password).score < 2) {
        errs.password =
          "Choose a stronger password (mix letters, numbers, or symbols).";
      }
    }

    if (!confirm) {
      errs.confirm = "Please confirm your new password.";
    } else if (password && password !== confirm) {
      errs.confirm = "Passwords do not match.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      const msg = error.message.toLowerCase();
      if (
        msg.includes("session") ||
        msg.includes("missing") ||
        msg.includes("jwt") ||
        msg.includes("auth")
      ) {
        setServerError(
          "Your reset session has expired or was opened in a different browser. Please request a new reset link.",
        );
        setPending(false);
        return;
      }
      setServerError(error.message);
      setPending(false);
      return;
    }
    router.push(after === "admin" ? "/admin/login" : "/account");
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
          label="Confirm new password"
          value={confirm}
          onChange={(v) => {
            setConfirm(v);
            clearField("confirm");
          }}
          showMeter={false}
          hasError={Boolean(fieldErrors.confirm)}
        />
        {fieldErrors.confirm && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.confirm}
          </p>
        )}
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error"
        >
          <p>{serverError}</p>
          {(serverError.toLowerCase().includes("expired") ||
            serverError.toLowerCase().includes("session")) && (
            <p className="mt-2">
              <a
                href={after === "admin" ? "/admin/forgot-password" : "/forgot-password"}
                className="font-semibold text-rust underline"
              >
                Request a new reset link
              </a>
            </p>
          )}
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
