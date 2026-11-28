"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function maxDob20YearsAgo(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - MIN_DRIVER_AGE);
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
      <span className="mb-1 block text-xs font-medium text-stone">
        {label}
        {hint && (
          <span className="ml-1 text-stone/70">({hint})</span>
        )}
        {isRequired && <span className="ml-0.5 text-rust">*</span>}
      </span>
      <input
        name={name}
        type={type}
        required={isRequired}
        defaultValue={defaultVal}
        className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        {...rest}
      />
    </label>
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
  const [pending, startTransition] = useTransition();
  // Merge: profile defaults fill empty fields; saved driverJson wins (user edited it)
  const mergedDriver: Record<string, string> = {};
  const fields: (keyof ProfileDefaults)[] = [
    "firstName", "lastName", "email", "phone", "dob",
    "licenceNumber", "licenceCountry", "licenceClass", "licenceExpiry",
    "address1", "address2", "city", "postcode", "country",
  ];
  for (const f of fields) {
    const saved = initial.driver[f] ?? "";
    const fromProfile = profileDefaults?.[f] ?? "";
    mergedDriver[f] = saved || fromProfile;
  }
  const d = mergedDriver;
  const d2 = initial.driver2 ?? {};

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
    const driver2 = showSecond ? extract(form, "d2_") : undefined;
    if (driver2 && Object.keys(driver2).length === 0) {
      setError("Fill the second driver or uncheck.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await updateDriverDetails(bookingId, driver, driver2, smsAvailable ? smsOptIn : false);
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
    <form onSubmit={submit} className="space-y-6">
      <fieldset className="rounded-sm border border-fog bg-white p-6">
        <legend className="px-2 text-sm font-medium text-ink">Primary driver</legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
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

          <FormField
            label="Date of birth"
            name="d1_dob"
            type="date"
            optional
            defaultVal={d.dob}
            max={maxDob20YearsAgo()}
            hint={`must be ${MIN_DRIVER_AGE}+`}
            onInvalid={(e: React.FormEvent<HTMLInputElement>) =>
              (e.currentTarget as HTMLInputElement).setCustomValidity(
                `Driver must be at least ${MIN_DRIVER_AGE} years old`,
              )
            }
            onInput={(e: React.FormEvent<HTMLInputElement>) =>
              (e.currentTarget as HTMLInputElement).setCustomValidity("")
            }
          />

          <FormField
            label="Licence number"
            name="d1_licenceNumber"
            defaultVal={d.licenceNumber}
            maxLength={20}
            placeholder="e.g. AB123456"
            title="Licence number must be 5-20 characters"
            minLength={5}
            onInvalid={(e: React.FormEvent<HTMLInputElement>) =>
              (e.currentTarget as HTMLInputElement).setCustomValidity(
                "Licence number must be at least 5 characters",
              )
            }
            onInput={(e: React.FormEvent<HTMLInputElement>) =>
              (e.currentTarget as HTMLInputElement).setCustomValidity("")
            }
          />

          <FormField label="Licence country" name="d1_licenceCountry" optional defaultVal={d.licenceCountry ?? "NZ"} maxLength={50} />

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone">
              Licence class
            </span>
            <select
              name="d1_licenceClass"
              defaultValue={d.licenceClass ?? ""}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            >
              <option value="">(not specified)</option>
              {LICENCE_CLASSES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>

          <FormField
            label="Licence expiry"
            name="d1_licenceExpiry"
            type="date"
            optional
            defaultVal={d.licenceExpiry}
            min={tomorrowLocal()}
            hint="must be valid for rental period if provided"
            onInvalid={(e: React.FormEvent<HTMLInputElement>) =>
              (e.currentTarget as HTMLInputElement).setCustomValidity(
                "Licence must be valid for the rental period",
              )
            }
            onInput={(e: React.FormEvent<HTMLInputElement>) =>
              (e.currentTarget as HTMLInputElement).setCustomValidity("")
            }
          />

          <FormField label="Address line 1" name="d1_address1" optional defaultVal={d.address1} maxLength={200} />
          <FormField label="Address line 2" name="d1_address2" required={false} defaultVal={d.address2} maxLength={200} />
          <FormField label="City" name="d1_city" optional defaultVal={d.city} maxLength={100} />
          <FormField label="Postcode" name="d1_postcode" optional defaultVal={d.postcode} maxLength={20} />
          <FormField label="Country" name="d1_country" optional defaultVal={d.country ?? "NZ"} maxLength={50} />
        </div>
      </fieldset>

      {smsAvailable && (
        <label className="flex items-start gap-3 rounded-sm border border-fog bg-white p-4 text-sm text-ink">
          <input
            type="checkbox"
            checked={smsOptIn}
            onChange={(e) => setSmsOptIn(e.target.checked)}
            className="mt-0.5 h-4 w-4"
          />
          <span>
            <span className="font-medium">SMS reminders</span>
            <span className="mt-1 block text-xs text-stone">
              We will remind you before pickup and return. NZ mobile numbers only.
            </span>
          </span>
        </label>
      )}

      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={showSecond}
          onChange={(e) => onToggleSecond(e.target.checked)}
          className="h-4 w-4"
        />
        Add a second driver ($10/day)
      </label>

      {showSecond && (
        <fieldset className="rounded-sm border border-fog bg-white p-6">
          <legend className="px-2 text-sm font-medium text-ink">Second driver</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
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

            <FormField
              label="Date of birth"
              name="d2_dob"
              type="date"
              optional
              defaultVal={d2.dob}
              max={maxDob20YearsAgo()}
              hint={`must be ${MIN_DRIVER_AGE}+`}
              onInvalid={(e: React.FormEvent<HTMLInputElement>) =>
                (e.currentTarget as HTMLInputElement).setCustomValidity(
                  `Driver must be at least ${MIN_DRIVER_AGE} years old`,
                )
              }
              onInput={(e: React.FormEvent<HTMLInputElement>) =>
                (e.currentTarget as HTMLInputElement).setCustomValidity("")
              }
            />

            <FormField
              label="Licence number"
              name="d2_licenceNumber"
              defaultVal={d2.licenceNumber}
              maxLength={20}
              placeholder="e.g. AB123456"
              minLength={5}
            />

            <FormField label="Licence country" name="d2_licenceCountry" optional defaultVal={d2.licenceCountry ?? "NZ"} maxLength={50} />

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-stone">
                Licence class
              </span>
              <select
                name="d2_licenceClass"
                defaultValue={d2.licenceClass ?? ""}
                className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
              >
                <option value="">(not specified)</option>
                {LICENCE_CLASSES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>

            <FormField
              label="Licence expiry"
              name="d2_licenceExpiry"
              type="date"
              optional
              defaultVal={d2.licenceExpiry}
              min={tomorrowLocal()}
              hint="must be valid for rental period if provided"
              onInvalid={(e: React.FormEvent<HTMLInputElement>) =>
                (e.currentTarget as HTMLInputElement).setCustomValidity(
                  "Licence must be valid for the rental period",
                )
              }
              onInput={(e: React.FormEvent<HTMLInputElement>) =>
                (e.currentTarget as HTMLInputElement).setCustomValidity("")
              }
            />

            <FormField label="Address line 1" name="d2_address1" optional defaultVal={d2.address1} maxLength={200} />
            <FormField label="Address line 2" name="d2_address2" required={false} defaultVal={d2.address2} maxLength={200} />
            <FormField label="City" name="d2_city" optional defaultVal={d2.city} maxLength={100} />
            <FormField label="Postcode" name="d2_postcode" optional defaultVal={d2.postcode} maxLength={20} />
            <FormField label="Country" name="d2_country" optional defaultVal={d2.country ?? "NZ"} maxLength={50} />
          </div>
        </fieldset>
      )}

      {error && <p className="text-xs text-error">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save and continue"}
      </button>
    </form>
  );
}
