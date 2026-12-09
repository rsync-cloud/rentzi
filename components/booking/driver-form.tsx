"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DatePicker } from "@/components/customer/date-picker";
import { CustomDropdown } from "@/components/customer/custom-dropdown";
import {
  updateDriverDetails,
  setSecondDriver,
} from "@/app/(customer)/booking/actions";

const LICENCE_CLASSES = ["Full", "Restricted", "International"] as const;
const MIN_DRIVER_AGE = 20;

export type ProfileDefaults = {
  email: string;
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

function maxDob20YearsAgo(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - MIN_DRIVER_AGE);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function defaultAdultDob(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 30);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function tomorrowLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function FormField({
  label,
  name,
  type = "text",
  required = true,
  optional = false,
  defaultVal,
  hint,
  ...rest
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  optional?: boolean;
  defaultVal?: string;
  hint?: string;
  [key: string]: unknown;
}) {
  const isRequired = required && !optional;
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-stone">
        {label}
        {hint && <span className="ml-1 text-stone/70">({hint})</span>}
        {isRequired && <span className="ml-0.5 text-rust">*</span>}
      </span>
      <input
        name={name}
        type={type}
        required={isRequired}
        defaultValue={defaultVal}
        className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
        {...rest}
      />
    </label>
  );
}

function CuteErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-rust/30 bg-rust/10 px-4 py-3 text-xs font-medium text-rust-dark"
    >
      <span aria-hidden="true" className="mt-0.5 text-sm leading-none">
        ✨
      </span>
      <span>{message}</span>
    </div>
  );
}

export function DriverForm({
  bookingId,
  smsAvailable,
  profileDefaults,
  initial,
}: {
  bookingId: string;
  smsAvailable: boolean;
  profileDefaults: ProfileDefaults | null;
  initial: {
    driver: Record<string, string>;
    driver2: Record<string, string> | null;
    smsOptIn?: boolean;
  };
}) {
  const router = useRouter();
  const [showSecond, setShowSecond] = useState(!!initial.driver2);
  const [smsOptIn, setSmsOptIn] = useState(initial.smsOptIn ?? false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const mergedDriver: Record<string, string> = {};
  const fields: (keyof ProfileDefaults)[] = [
    "firstName",
    "lastName",
    "email",
    "phone",
    "dob",
    "licenceNumber",
    "licenceCountry",
    "licenceClass",
    "licenceExpiry",
    "address1",
    "address2",
    "city",
    "postcode",
    "country",
  ];
  for (const f of fields) {
    const saved = initial.driver[f] ?? "";
    const fromProfile = profileDefaults?.[f] ?? "";
    mergedDriver[f] = saved || fromProfile;
  }
  const d = mergedDriver;
  const d2 = initial.driver2 ?? {};

  const [d1Dob, setD1Dob] = useState(d.dob ?? "");
  const [d1Expiry, setD1Expiry] = useState(d.licenceExpiry ?? "");
  const [d1LicenceClass, setD1LicenceClass] = useState(d.licenceClass ?? "");
  const [d2Dob, setD2Dob] = useState(d2.dob ?? "");
  const [d2Expiry, setD2Expiry] = useState(d2.licenceExpiry ?? "");
  const [d2LicenceClass, setD2LicenceClass] = useState(d2.licenceClass ?? "");

  const maxDob = maxDob20YearsAgo();
  const minExpiry = tomorrowLocal();

  function extract(form: HTMLFormElement, prefix: string): Record<string, string> {
    const fd = new FormData(form);
    const out: Record<string, string> = {};
    for (const [k, v] of fd.entries()) {
      if (typeof v !== "string" || !k.startsWith(prefix)) continue;
      out[k.slice(prefix.length)] = v;
    }
    return out;
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const driver = extract(form, "d1_");
    driver.dob = d1Dob;
    driver.licenceExpiry = d1Expiry;

    if (d1Dob && d1Dob > maxDob) {
      setError(`Primary driver needs to be at least ${MIN_DRIVER_AGE} years old.`);
      return;
    }

    let driver2: Record<string, string> | undefined;
    if (showSecond) {
      driver2 = extract(form, "d2_");
      driver2.dob = d2Dob;
      driver2.licenceExpiry = d2Expiry;
      if (Object.keys(driver2).length === 0) {
        setError("Please fill in the second driver details or uncheck the option.");
        return;
      }
      if (d2Dob && d2Dob > maxDob) {
        setError(`Second driver needs to be at least ${MIN_DRIVER_AGE} years old.`);
        return;
      }
    }

    setError(null);
    startTransition(async () => {
      const res = await updateDriverDetails(
        bookingId,
        driver,
        driver2,
        smsAvailable ? smsOptIn : false,
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      router.push(`/booking/${bookingId}/payment`);
    });
  }

  async function onToggleSecond(enabled: boolean) {
    setShowSecond(enabled);
    const res = await setSecondDriver(bookingId, enabled);
    if (!res.ok) {
      setError(res.error);
      setShowSecond(!enabled);
      return;
    }
    router.refresh();
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-6">
      <fieldset className="rounded-2xl border border-fog bg-bone/35 p-5 sm:p-6">
        <legend className="rounded-full border border-fog bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ink">
          Primary driver
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <FormField label="First name" name="d1_firstName" defaultVal={d.firstName} maxLength={50} />
          <FormField label="Last name" name="d1_lastName" defaultVal={d.lastName} maxLength={50} />
          <FormField label="Email" name="d1_email" type="email" defaultVal={d.email} />
          <FormField
            label="Phone"
            name="d1_phone"
            type="tel"
            defaultVal={d.phone}
            maxLength={30}
            pattern="\+?[0-9][0-9\s\-()]{6,25}"
            title="Enter a valid phone number (e.g. +64 21 123 4567 or 021 123 4567)"
          />

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">
              Date of birth <span className="text-stone/70">({MIN_DRIVER_AGE}+)</span>
            </span>
            <DatePicker
              value={d1Dob}
              onChange={setD1Dob}
              max={maxDob}
              fallbackViewIso={d1Dob || defaultAdultDob()}
              ariaLabel="Primary driver date of birth"
              mode="dob"
            />
          </div>

          <FormField
            label="Licence number"
            name="d1_licenceNumber"
            defaultVal={d.licenceNumber}
            maxLength={20}
            placeholder="e.g. AB123456"
            minLength={5}
          />

          <FormField
            label="Licence country"
            name="d1_licenceCountry"
            optional
            defaultVal={d.licenceCountry ?? "NZ"}
            maxLength={50}
          />

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Licence class</span>
            <CustomDropdown
              name="d1_licenceClass"
              ariaLabel="Primary driver licence class"
              value={d1LicenceClass}
              onChange={setD1LicenceClass}
              options={[
                { value: "", label: "(not specified)" },
                ...LICENCE_CLASSES.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">
              Licence expiry <span className="text-stone/70">(optional)</span>
            </span>
            <DatePicker
              value={d1Expiry}
              onChange={setD1Expiry}
              min={minExpiry}
              fallbackViewIso={d1Expiry || minExpiry}
              ariaLabel="Primary driver licence expiry"
              mode="pickup"
            />
          </div>

          <FormField label="Address line 1" name="d1_address1" optional defaultVal={d.address1} maxLength={200} />
          <FormField label="Address line 2" name="d1_address2" required={false} defaultVal={d.address2} maxLength={200} />
          <FormField label="City" name="d1_city" optional defaultVal={d.city} maxLength={100} />
          <FormField label="Postcode" name="d1_postcode" optional defaultVal={d.postcode} maxLength={20} />
          <FormField label="Country" name="d1_country" optional defaultVal={d.country ?? "NZ"} maxLength={50} />
        </div>
      </fieldset>

      {smsAvailable && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-fog bg-bone/50 p-4 text-sm text-ink">
          <input
            type="checkbox"
            checked={smsOptIn}
            onChange={(e) => setSmsOptIn(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-rust"
          />
          <span>
            <span className="font-semibold">SMS reminders</span>
            <span className="mt-1 block text-xs text-stone">
              We will remind you before pickup and return. NZ mobile numbers only.
            </span>
          </span>
        </label>
      )}

      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-fog bg-bone/50 px-4 py-3 text-sm font-medium text-ink">
        <input
          type="checkbox"
          checked={showSecond}
          onChange={(e) => onToggleSecond(e.target.checked)}
          className="h-4 w-4 accent-rust"
        />
        <span>Add a second driver ($10/day)</span>
      </label>

      {showSecond && (
        <fieldset className="rounded-2xl border border-fog bg-bone/35 p-5 sm:p-6">
          <legend className="rounded-full border border-fog bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ink">
            Second driver
          </legend>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <FormField label="First name" name="d2_firstName" defaultVal={d2.firstName} maxLength={50} />
            <FormField label="Last name" name="d2_lastName" defaultVal={d2.lastName} maxLength={50} />
            <FormField label="Email" name="d2_email" type="email" defaultVal={d2.email} />
            <FormField
              label="Phone"
              name="d2_phone"
              type="tel"
              defaultVal={d2.phone}
              maxLength={30}
              pattern="\+?[0-9][0-9\s\-()]{6,25}"
              title="Enter a valid phone number (e.g. +64 21 123 4567 or 021 123 4567)"
            />

            <div>
              <span className="mb-1.5 block text-xs font-medium text-stone">
                Date of birth <span className="text-stone/70">({MIN_DRIVER_AGE}+)</span>
              </span>
              <DatePicker
                value={d2Dob}
                onChange={setD2Dob}
                max={maxDob}
                fallbackViewIso={d2Dob || defaultAdultDob()}
                ariaLabel="Second driver date of birth"
                mode="dob"
              />
            </div>

            <FormField
              label="Licence number"
              name="d2_licenceNumber"
              defaultVal={d2.licenceNumber}
              maxLength={20}
              placeholder="e.g. AB123456"
              minLength={5}
            />

            <FormField
              label="Licence country"
              name="d2_licenceCountry"
              optional
              defaultVal={d2.licenceCountry ?? "NZ"}
              maxLength={50}
            />

            <div>
              <span className="mb-1.5 block text-xs font-medium text-stone">Licence class</span>
              <CustomDropdown
                name="d2_licenceClass"
                ariaLabel="Second driver licence class"
                value={d2LicenceClass}
                onChange={setD2LicenceClass}
                options={[
                  { value: "", label: "(not specified)" },
                  ...LICENCE_CLASSES.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-stone">
                Licence expiry <span className="text-stone/70">(optional)</span>
              </span>
              <DatePicker
                value={d2Expiry}
                onChange={setD2Expiry}
                min={minExpiry}
                fallbackViewIso={d2Expiry || minExpiry}
                ariaLabel="Second driver licence expiry"
                mode="pickup"
              />
            </div>

            <FormField label="Address line 1" name="d2_address1" optional defaultVal={d2.address1} maxLength={200} />
            <FormField label="Address line 2" name="d2_address2" required={false} defaultVal={d2.address2} maxLength={200} />
            <FormField label="City" name="d2_city" optional defaultVal={d2.city} maxLength={100} />
            <FormField label="Postcode" name="d2_postcode" optional defaultVal={d2.postcode} maxLength={20} />
            <FormField label="Country" name="d2_country" optional defaultVal={d2.country ?? "NZ"} maxLength={50} />
          </div>
        </fieldset>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-rust/40 bg-gradient-to-r from-rust/10 via-amber-500/10 to-bush/10 px-4 py-3.5 text-sm font-medium text-ink shadow-2xs"
        >
          <p className="font-semibold text-rust">{error}</p>
          {Object.values(fieldErrors).length > 0 && (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-stone">
              {Object.values(fieldErrors).map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-rust px-6 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving..." : "Continue"}
      </button>
    </form>
  );
}
