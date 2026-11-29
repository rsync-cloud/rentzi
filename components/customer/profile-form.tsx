"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveProfile } from "@/app/(customer)/account/profile/actions";

type Initial = {
  firstName: string;
  lastName: string;
  phone: string;
  dob: string;
  licenceNumber: string;
  licenceCountry: string;
  licenceClass: string;
  licenceExpiry: string;
  address1: string;
  address2: string;
  city: string;
  postcode: string;
  country: string;
};

export function ProfileForm({ email, initial }: { email: string; initial: Initial }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  function set<K extends keyof Initial>(key: K, value: Initial[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setSuccess(false);
    setFieldErrors((fe) => {
      if (!fe[key as string]) return fe;
      const next = { ...fe };
      delete next[key as string];
      return next;
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSuccess(false);

    const local: Record<string, string> = {};
    if (!form.firstName.trim()) local.firstName = "First name is required.";
    if (!form.lastName.trim()) local.lastName = "Last name is required.";
    if (!form.phone.trim()) {
      local.phone = "Phone number is required.";
    } else if (form.phone.replace(/\D/g, "").length < 7) {
      local.phone = "Phone number must have at least 7 digits.";
    }

    if (Object.keys(local).length > 0) {
      setFieldErrors(local);
      return;
    }

    startTransition(async () => {
      const res = await saveProfile(form);
      if (!res.ok) {
        if (res.fieldErrors?.length) {
          const map: Record<string, string> = {};
          for (const fe of res.fieldErrors) map[fe.field] = fe.message;
          setFieldErrors(map);
        } else {
          setError(res.error);
        }
        return;
      }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-6">
      <section className="rounded-2xl border border-fog bg-bone/40 p-5">
        <p className="eyebrow mb-3.5 text-bush">CONTACT</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Email" value={email} onChange={() => {}} disabled />
          <F
            label="Phone"
            value={form.phone}
            onChange={(v) => set("phone", v)}
            required
            error={fieldErrors.phone}
          />
          <F
            label="First name"
            value={form.firstName}
            onChange={(v) => set("firstName", v)}
            required
            error={fieldErrors.firstName}
          />
          <F
            label="Last name"
            value={form.lastName}
            onChange={(v) => set("lastName", v)}
            required
            error={fieldErrors.lastName}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-fog bg-bone/40 p-5">
        <p className="eyebrow mb-3.5 text-bush">DRIVER LICENCE</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <F
            label="Date of birth"
            value={form.dob}
            onChange={(v) => set("dob", v)}
            type="date"
            error={fieldErrors.dob}
          />
          <F
            label="Licence number"
            value={form.licenceNumber}
            onChange={(v) => set("licenceNumber", v)}
            error={fieldErrors.licenceNumber}
          />
          <F
            label="Licence country"
            value={form.licenceCountry}
            onChange={(v) => set("licenceCountry", v)}
            error={fieldErrors.licenceCountry}
          />
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">
              Licence class
            </span>
            <select
              value={form.licenceClass}
              onChange={(e) => set("licenceClass", e.target.value)}
              className="w-full rounded-xl border border-fog bg-white px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
            >
              <option>Full</option>
              <option>Restricted</option>
              <option>International</option>
            </select>
            {fieldErrors.licenceClass && (
              <p role="alert" className="mt-1 text-xs font-medium text-error">
                {fieldErrors.licenceClass}
              </p>
            )}
          </label>
          <F
            label="Licence expiry"
            value={form.licenceExpiry}
            onChange={(v) => set("licenceExpiry", v)}
            type="date"
            error={fieldErrors.licenceExpiry}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-fog bg-bone/40 p-5">
        <p className="eyebrow mb-3.5 text-bush">ADDRESS</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <F
            label="Address line 1"
            value={form.address1}
            onChange={(v) => set("address1", v)}
            error={fieldErrors.address1}
          />
          <F
            label="Address line 2"
            value={form.address2}
            onChange={(v) => set("address2", v)}
            error={fieldErrors.address2}
          />
          <F
            label="City"
            value={form.city}
            onChange={(v) => set("city", v)}
            error={fieldErrors.city}
          />
          <F
            label="Postcode"
            value={form.postcode}
            onChange={(v) => set("postcode", v)}
            error={fieldErrors.postcode}
          />
          <F
            label="Country"
            value={form.country}
            onChange={(v) => set("country", v)}
            error={fieldErrors.country}
          />
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error"
        >
          {error}
        </p>
      )}
      {success && (
        <p
          role="status"
          className="rounded-xl border border-success/40 bg-success/10 px-3.5 py-2.5 text-xs font-medium text-success"
        >
          Saved.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-rust px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving..." : "Save details"}
      </button>
    </form>
  );
}

function F({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  disabled = false,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-stone">
        {label}
        {required && <span className="ml-0.5 text-rust">*</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-ink transition-colors focus:outline-none focus:ring-2 disabled:bg-bone disabled:opacity-60 ${
          error
            ? "border-error focus:border-error focus:ring-error/25"
            : "border-fog focus:border-rust focus:ring-rust/25"
        }`}
      />
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-error">
          {error}
        </p>
      )}
    </label>
  );
}
