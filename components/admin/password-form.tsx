"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changePasswordAction } from "@/app/(admin)/admin/(shell)/profile/password/actions";
import { PasswordField } from "@/components/auth/password-field";
import { newPasswordSchema, scoreStrength } from "@/lib/validations/password";

function isStaleActionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return (
    msg.includes("Failed to fetch") ||
    msg.includes("UnrecognizedActionError") ||
    msg.includes("Server Action")
  );
}

export function PasswordForm({ isFirst }: { isFirst: boolean }) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [staleBuild, setStaleBuild] = useState(false);
  const [pending, startTransition] = useTransition();

  const checks = useMemo(
    () => [
      { ok: newPassword.length >= 12, label: "At least 12 characters" },
      { ok: /[a-z]/.test(newPassword), label: "Lowercase letter" },
      { ok: /[A-Z]/.test(newPassword), label: "Uppercase letter" },
      { ok: /[0-9]/.test(newPassword), label: "Number" },
      { ok: /[^A-Za-z0-9]/.test(newPassword), label: "Special character (!@#$%)" },
      {
        ok: newPassword.length > 0 && (isFirst || newPassword !== currentPassword),
        label: "Different from current password",
      },
      {
        ok: confirmPassword.length > 0 && newPassword === confirmPassword,
        label: "Confirm password matches",
      },
    ],
    [currentPassword, newPassword, confirmPassword, isFirst],
  );

  function validateClient(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!isFirst && !currentPassword.trim()) {
      errs.currentPassword = "Current password is required.";
    }
    const parsed = newPasswordSchema.safeParse(newPassword);
    if (!parsed.success) {
      errs.newPassword =
        parsed.error.issues[0]?.message ?? "Password does not meet complexity requirements.";
    } else if (scoreStrength(newPassword).score < 2) {
      errs.newPassword = "Choose a stronger password (mix letters, numbers, and symbols).";
    } else if (!isFirst && currentPassword === newPassword) {
      errs.newPassword = "New password must be different from your current password.";
    }

    if (!confirmPassword) {
      errs.confirmPassword = "Please confirm your new password.";
    } else if (newPassword !== confirmPassword) {
      errs.confirmPassword = "New passwords do not match.";
    }
    return errs;
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setStaleBuild(false);
    const errs = validateClient();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    startTransition(async () => {
      try {
        const res = await changePasswordAction({
          currentPassword,
          newPassword,
          confirmPassword,
          isFirst,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.push("/admin");
        router.refresh();
      } catch (err) {
        if (isStaleActionError(err)) {
          setStaleBuild(true);
          setError(
            "Your browser session or app bundle was updated. Reload the page and try again.",
          );
        } else {
          setError("Network error while updating password. Please try again.");
        }
      }
    });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      {!isFirst && (
        <div>
          <label htmlFor="currentPassword" className="mb-1.5 block text-xs font-semibold text-stone">
            Current password <span className="text-rust">*</span>
          </label>
          <input
            id="currentPassword"
            name="currentPassword"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value);
              setFieldErrors((prev) => ({ ...prev, currentPassword: "" }));
              setError(null);
            }}
            autoComplete="current-password"
            className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
              fieldErrors.currentPassword
                ? "border-error focus:border-error focus:ring-error/25"
                : "border-fog focus:border-rust focus:ring-rust/25"
            }`}
          />
          {fieldErrors.currentPassword && (
            <p role="alert" className="mt-1 text-xs font-medium text-error">
              {fieldErrors.currentPassword}
            </p>
          )}
        </div>
      )}

      <div>
        <PasswordField
          id="newPassword"
          name="newPassword"
          label="New password"
          value={newPassword}
          onChange={(v) => {
            setNewPassword(v);
            setFieldErrors((prev) => ({ ...prev, newPassword: "" }));
            setError(null);
          }}
          hasError={Boolean(fieldErrors.newPassword)}
        />
        {fieldErrors.newPassword && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.newPassword}
          </p>
        )}
      </div>

      <div>
        <PasswordField
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm new password"
          value={confirmPassword}
          onChange={(v) => {
            setConfirmPassword(v);
            setFieldErrors((prev) => ({ ...prev, confirmPassword: "" }));
            setError(null);
          }}
          showMeter={false}
          hasError={Boolean(fieldErrors.confirmPassword)}
        />
        {fieldErrors.confirmPassword && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.confirmPassword}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-fog bg-bone/70 p-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-stone">
          Password checklist
        </p>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {checks.map((c) => (
            <li
              key={c.label}
              className={`flex items-center gap-1.5 text-xs ${
                c.ok ? "font-medium text-emerald-800" : "text-stone"
              }`}
            >
              <span>{c.ok ? "✓" : "○"}</span>
              <span>{c.label}</span>
            </li>
          ))}
        </ul>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950"
        >
          <p>{error}</p>
          {staleBuild && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 rounded-lg border border-rose-500 bg-white px-3 py-1 text-xs font-semibold text-rose-950 hover:bg-rose-100"
            >
              Reload page now
            </button>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-rust px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending
          ? "Saving..."
          : isFirst
            ? "Set password and continue"
            : "Change password"}
      </button>
    </form>
  );
}
