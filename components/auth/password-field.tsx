"use client";

import { useMemo } from "react";
import { scoreStrength } from "@/lib/validations/password";

export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete = "new-password",
  required = true,
  showMeter = true,
  hasError = false,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  required?: boolean;
  showMeter?: boolean;
  hasError?: boolean;
}) {
  const strength = useMemo(() => scoreStrength(value), [value]);

  const colors = ["bg-fog", "bg-error", "bg-warning", "bg-success", "bg-success"];
  const widths = ["w-0", "w-1/4", "w-2/4", "w-3/4", "w-full"];

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-stone">
        {label} {required && <span className="text-rust">*</span>}
      </label>
      <input
        id={id}
        name={name}
        type="password"
        required={required}
        minLength={12}
        maxLength={128}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
          hasError
            ? "border-error focus:border-error focus:ring-error/25"
            : "border-fog focus:border-rust focus:ring-rust/25"
        }`}
      />
      {showMeter && value.length > 0 && (
        <div className="mt-2 space-y-2">
          <div className="h-1 w-full overflow-hidden rounded-full bg-fog/50">
            <div
              className={`h-full ${colors[strength.score]} ${widths[strength.score]} transition-all duration-200`}
            />
          </div>
          <p
            className={`text-[11px] font-medium ${
              strength.score >= 3
                ? "text-success"
                : strength.score === 2
                  ? "text-warning"
                  : "text-error"
            }`}
          >
            {strength.label}
          </p>
          <ul className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
            <Req ok={value.length >= 12} label="12+ characters" />
            <Req ok={/[a-z]/.test(value)} label="Lowercase" />
            <Req ok={/[A-Z]/.test(value)} label="Uppercase" />
            <Req ok={/[0-9]/.test(value)} label="Number" />
            <Req ok={/[^A-Za-z0-9]/.test(value)} label="Special char" />
          </ul>
        </div>
      )}
    </div>
  );
}

function Req({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={ok ? "text-success" : "text-stone"}>
      {ok ? "✓" : "○"} {label}
    </li>
  );
}
