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
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = newPasswordSchema.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Password does not meet requirements.");
      return;
    }
    if (scoreStrength(password).score < 2) {
      setError("Please choose a stronger password.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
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
        setError(
          "Your reset session has expired or was opened in a different browser. Please request a new reset link.",
        );
        setPending(false);
        return;
      }
      setError(error.message);
      setPending(false);
      return;
    }
    router.push(after === "admin" ? "/admin/login" : "/account");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PasswordField
        id="password"
        name="password"
        label="New password"
        value={password}
        onChange={setPassword}
      />
      <PasswordField
        id="confirm"
        name="confirm"
        label="Confirm new password"
        value={confirm}
        onChange={setConfirm}
        showMeter={false}
      />
      {error && (
        <div className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          <p>{error}</p>
          {(error.toLowerCase().includes("expired") ||
            error.toLowerCase().includes("session")) && (
            <p className="mt-2">
              <a
                href={after === "admin" ? "/admin/forgot-password" : "/forgot-password"}
                className="font-medium text-rust underline"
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
        className="w-full rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving..." : "Set new password"}
      </button>
    </form>
  );
}