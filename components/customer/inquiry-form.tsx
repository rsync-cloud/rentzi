"use client";

import { useActionState, useState } from "react";
import { submitInquiry, type InquiryState } from "@/app/(customer)/inquire/actions";
import { DatePicker } from "@/components/customer/date-picker";
import { VEHICLE_NEEDS } from "@/lib/validations/inquiry";

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function InquiryForm({
  defaults,
}: {
  defaults: {
    pickupDate: string;
    returnDate: string;
    vehicleNeed: string;
    message?: string;
    defaultLocation?: string;
    source?: string;
  };
}) {
  const [state, formAction, pending] = useActionState<InquiryState, FormData>(
    submitInquiry,
    null,
  );
  const [pickupDate, setPickupDate] = useState(defaults.pickupDate);
  const [returnDate, setReturnDate] = useState(defaults.returnDate);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  function clearField(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setServerError(null);
  }

  const minToday = todayIso();
  const displayServerError =
    serverError ?? (state?.ok === false ? state.error : null);

  return (
    <form
      noValidate
      action={formAction}
      onSubmit={(e) => {
        const fd = new FormData(e.currentTarget);
        const fullNameVal = String(fd.get("fullName") ?? "").trim();
        const phoneVal = String(fd.get("phone") ?? "").trim();
        const emailVal = String(fd.get("email") ?? "").trim();
        const needVal = String(fd.get("vehicleNeed") ?? "").trim();
        const errs: Record<string, string> = {};

        if (!fullNameVal) errs.fullName = "Full name is required.";
        if (!phoneVal) errs.phone = "Phone number is required.";
        else if (!/^\+?[0-9][0-9\s\-()]{6,25}$/.test(phoneVal)) {
          errs.phone = "Enter a valid phone number (e.g. +64 21 123 4567).";
        }
        if (emailVal && !isValidEmail(emailVal)) {
          errs.email = "Enter a valid email address (e.g. name@example.com).";
        }
        if (!pickupDate) errs.pickupDate = "Pickup date is required.";
        if (!returnDate) errs.returnDate = "Return date is required.";
        else if (pickupDate && returnDate < pickupDate) {
          errs.returnDate = "Return date should be on or after your pickup date.";
        }
        if (defaults.source !== "overbook" && !needVal) {
          errs.vehicleNeed = "Please select what you need.";
        }

        if (Object.keys(errs).length > 0) {
          e.preventDefault();
          setFieldErrors(errs);
          return;
        }
        setFieldErrors({});
        setServerError(null);
      }}
      className="space-y-4"
    >
      <input
        type="text"
        name="honeypot"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />
      <input type="hidden" name="source" value={defaults.source ?? ""} />
      <input type="hidden" name="pickupDate" value={pickupDate} />
      <input type="hidden" name="returnDate" value={returnDate} />

      <div>
        <label htmlFor="fullName" className="mb-1.5 block text-xs font-medium text-stone">
          Full name <span className="text-rust">*</span>
        </label>
        <input
          id="fullName"
          name="fullName"
          required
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
        <label htmlFor="phone" className="mb-1.5 block text-xs font-medium text-stone">
          Phone <span className="text-rust">*</span>
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          required
          maxLength={30}
          autoComplete="tel"
          placeholder="021 123 4567"
          onChange={() => clearField("phone")}
          className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
            fieldErrors.phone
              ? "border-error focus:border-error focus:ring-error/25"
              : "border-fog focus:border-rust focus:ring-rust/25"
          }`}
        />
        {fieldErrors.phone ? (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.phone}
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-stone">
            Primary contact - we will call you back on this number.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-stone">
          Email <span className="text-stone/60">(optional)</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          maxLength={255}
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

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">
            Pickup date <span className="text-rust">*</span>
          </span>
          <DatePicker
            value={pickupDate}
            onChange={(v) => {
              clearField("pickupDate");
              setPickupDate(v);
              if (returnDate && v && returnDate < v) {
                setReturnDate("");
              }
            }}
            min={minToday}
            ariaLabel="Pickup date"
            mode="pickup"
          />
          {fieldErrors.pickupDate && (
            <p role="alert" className="mt-1 text-xs font-medium text-error">
              {fieldErrors.pickupDate}
            </p>
          )}
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">
            Return date <span className="text-rust">*</span>
          </span>
          <DatePicker
            value={returnDate}
            onChange={(v) => {
              clearField("returnDate");
              setReturnDate(v);
            }}
            min={pickupDate || minToday}
            fallbackViewIso={pickupDate || minToday}
            rangeStartIso={pickupDate || undefined}
            ariaLabel="Return date"
            mode="return"
          />
          {fieldErrors.returnDate && (
            <p role="alert" className="mt-1 text-xs font-medium text-error">
              {fieldErrors.returnDate}
            </p>
          )}
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 block text-xs font-medium text-stone">
          Location <span className="text-rust">*</span>
        </legend>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-fog bg-bone/50 px-3.5 py-2.5 text-sm font-medium text-ink">
            <input
              type="radio"
              name="location"
              value="Auckland"
              required
              defaultChecked={defaults.defaultLocation !== "Hamilton"}
              className="accent-rust"
            />
            <span>Auckland</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-fog bg-bone/50 px-3.5 py-2.5 text-sm font-medium text-ink">
            <input
              type="radio"
              name="location"
              value="Hamilton"
              defaultChecked={defaults.defaultLocation === "Hamilton"}
              className="accent-rust"
            />
            <span>Hamilton</span>
          </label>
        </div>
      </fieldset>

      {defaults.source === "overbook" ? (
        <input type="hidden" name="vehicleNeed" value="Other" />
      ) : (
        <div>
          <label htmlFor="vehicleNeed" className="mb-1.5 block text-xs font-medium text-stone">
            What do you need? <span className="text-rust">*</span>
          </label>
          <select
            id="vehicleNeed"
            name="vehicleNeed"
            required
            defaultValue={defaults.vehicleNeed}
            onChange={() => clearField("vehicleNeed")}
            className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
              fieldErrors.vehicleNeed
                ? "border-error focus:border-error focus:ring-error/25"
                : "border-fog focus:border-rust focus:ring-rust/25"
            }`}
          >
            <option value="">Select...</option>
            {VEHICLE_NEEDS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          {fieldErrors.vehicleNeed && (
            <p role="alert" className="mt-1 text-xs font-medium text-error">
              {fieldErrors.vehicleNeed}
            </p>
          )}
        </div>
      )}

      <div>
        <label htmlFor="message" className="mb-1.5 block text-xs font-medium text-stone">
          Anything else? <span className="text-stone/60">(optional)</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          maxLength={500}
          defaultValue={defaults.message ?? ""}
          placeholder="E.g. need a tow bar, travelling with three children, prefer automatic..."
          className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
        />
      </div>

      {displayServerError && (
        <p
          role="alert"
          className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error"
        >
          {displayServerError}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:opacity-60 sm:text-base"
      >
        {pending ? "Sending..." : "Send inquiry"}
      </button>
    </form>
  );
}
