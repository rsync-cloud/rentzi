"use client";

import { useActionState, useState } from "react";
import { submitContact, type ContactState } from "@/app/(customer)/contact/actions";

const initialState: ContactState = null;

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function ContactForm() {
  const [state, action, pending] = useActionState(submitContact, initialState);
  const [messageLength, setMessageLength] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function clearField(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  return (
    <form
      noValidate
      action={action}
      onSubmit={(e) => {
        const fd = new FormData(e.currentTarget);
        const nameVal = String(fd.get("fullName") ?? "").trim();
        const phoneVal = String(fd.get("phone") ?? "").trim();
        const emailVal = String(fd.get("email") ?? "").trim();
        const msgVal = String(fd.get("message") ?? "").trim();
        const errs: Record<string, string> = {};

        if (!nameVal) errs.fullName = "Name is required.";
        else if (nameVal.length < 2) errs.fullName = "Name must be at least 2 characters.";

        if (!phoneVal) errs.phone = "Phone number is required.";
        else if (phoneVal.replace(/\D/g, "").length < 7) {
          errs.phone = "Enter a valid phone number (at least 7 digits).";
        }

        if (emailVal && !isValidEmail(emailVal)) {
          errs.email = "Enter a valid email address (e.g. name@example.com).";
        }

        if (!msgVal) errs.message = "Message is required.";
        else if (msgVal.length < 10) {
          errs.message = "Message must be at least 10 characters.";
        }

        if (Object.keys(errs).length > 0) {
          e.preventDefault();
          setFieldErrors(errs);
          return;
        }
        setFieldErrors({});
      }}
      className="space-y-4"
    >
      <input
        type="text"
        name="honeypot"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      <div>
        <label htmlFor="c-name" className="mb-1.5 block text-xs font-medium text-stone">
          Name <span className="text-rust">*</span>
        </label>
        <input
          id="c-name"
          name="fullName"
          type="text"
          required
          minLength={2}
          maxLength={100}
          autoComplete="name"
          onChange={() => clearField("fullName")}
          className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
            fieldErrors.fullName
              ? "border-error focus:border-error focus:ring-error/25"
              : "border-fog focus:border-rust focus:ring-rust/25"
          }`}
        />
        {fieldErrors.fullName && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.fullName}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="c-phone" className="mb-1.5 block text-xs font-medium text-stone">
          Phone <span className="text-rust">*</span>
        </label>
        <input
          id="c-phone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          placeholder="021 555 0000"
          onChange={() => clearField("phone")}
          className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
            fieldErrors.phone
              ? "border-error focus:border-error focus:ring-error/25"
              : "border-fog focus:border-rust focus:ring-rust/25"
          }`}
        />
        {fieldErrors.phone && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.phone}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="c-email" className="mb-1.5 block text-xs font-medium text-stone">
          Email <span className="text-stone/60">(optional)</span>
        </label>
        <input
          id="c-email"
          name="email"
          type="email"
          maxLength={254}
          autoComplete="email"
          onChange={() => clearField("email")}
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
        <label htmlFor="c-message" className="mb-1.5 block text-xs font-medium text-stone">
          Message <span className="text-rust">*</span>
        </label>
        <textarea
          id="c-message"
          name="message"
          rows={5}
          required
          minLength={10}
          maxLength={2000}
          onChange={(e) => {
            setMessageLength(e.target.value.length);
            clearField("message");
          }}
          className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
            fieldErrors.message
              ? "border-error focus:border-error focus:ring-error/25"
              : "border-fog focus:border-rust focus:ring-rust/25"
          }`}
        />
        {fieldErrors.message ? (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.message}
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-stone">
            {messageLength}/2000 characters (min 10)
          </p>
        )}
      </div>

      {state?.ok === false && (
        <p
          role="alert"
          className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error"
        >
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending..." : "Send message"}
      </button>

      <p className="text-center text-xs text-stone">
        We reply within a few hours during opening times.
      </p>
    </form>
  );
}
