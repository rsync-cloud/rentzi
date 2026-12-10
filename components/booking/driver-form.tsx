"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DatePicker } from "@/components/customer/date-picker";
import { CustomDropdown } from "@/components/customer/custom-dropdown";
import {
  updateDriverDetails,
  setAdditionalDriverCount,
} from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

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

type ExtraDriverState = {
  firstName: string;
  lastName: string;
  email: string;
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

function emptyExtraDriver(): ExtraDriverState {
  return {
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    dob: "",
    licenceNumber: "",
    licenceCountry: "NZ",
    licenceClass: "",
    licenceExpiry: "",
    address1: "",
    address2: "",
    city: "",
    postcode: "",
    country: "NZ",
  };
}

function hydrateExtraDrivers(raw: Record<string, unknown> | null): ExtraDriverState[] {
  if (!raw) return [];
  if (Array.isArray(raw._extraDrivers) && raw._extraDrivers.length > 0) {
    return raw._extraDrivers.slice(0, 5).map((item) => {
      const rec = (item ?? {}) as Record<string, string>;
      return {
        ...emptyExtraDriver(),
        ...rec,
        licenceCountry: rec.licenceCountry || "NZ",
        country: rec.country || "NZ",
      };
    });
  }
  const hasAny =
    typeof raw.firstName === "string" ||
    typeof raw.lastName === "string" ||
    typeof raw.licenceNumber === "string";
  if (hasAny) {
    const rec = raw as Record<string, string>;
    return [
      {
        ...emptyExtraDriver(),
        ...rec,
        licenceCountry: rec.licenceCountry || "NZ",
        country: rec.country || "NZ",
      },
    ];
  }
  if (typeof raw._driverCount === "number" && raw._driverCount > 0) {
    return Array.from({ length: Math.min(5, Math.round(raw._driverCount)) }, () =>
      emptyExtraDriver(),
    );
  }
  return [];
}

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
  value,
  onChange,
  hint,
  ...rest
}: {
  label: string;
  name?: string;
  type?: string;
  required?: boolean;
  optional?: boolean;
  defaultVal?: string;
  value?: string;
  onChange?: (val: string) => void;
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
        {...(value !== undefined
          ? {
              value,
              onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange?.(e.target.value),
            }
          : { defaultValue: defaultVal })}
        className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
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
  additionalDriverDailyRate = 1000,
  days = 1,
}: {
  bookingId: string;
  smsAvailable: boolean;
  profileDefaults: ProfileDefaults | null;
  initial: {
    driver: Record<string, string>;
    driver2: Record<string, unknown> | null;
    smsOptIn?: boolean;
  };
  additionalDriverDailyRate?: number;
  days?: number;
}) {
  const router = useRouter();
  const [extraDrivers, setExtraDrivers] = useState<ExtraDriverState[]>(() =>
    hydrateExtraDrivers(initial.driver2),
  );
  const [smsOptIn, setSmsOptIn] = useState(initial.smsOptIn ?? false);
  const [updatingCount, setUpdatingCount] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const [d1Dob, setD1Dob] = useState(d.dob ?? "");
  const [d1Expiry, setD1Expiry] = useState(d.licenceExpiry ?? "");
  const [d1LicenceClass, setD1LicenceClass] = useState(d.licenceClass ?? "");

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

  async function handleDriverCountChange(nextCount: number) {
    const clamped = Math.max(0, Math.min(5, Math.round(nextCount)));
    const prev = extraDrivers;
    const nextList =
      clamped > prev.length
        ? [...prev, ...Array.from({ length: clamped - prev.length }, () => emptyExtraDriver())]
        : prev.slice(0, clamped);

    setExtraDrivers(nextList);
    setUpdatingCount(true);
    setError(null);
    const res = await setAdditionalDriverCount(bookingId, clamped);
    setUpdatingCount(false);
    if (!res.ok) {
      setExtraDrivers(prev);
      setError(res.error);
      return;
    }
    router.refresh();
  }

  function updateExtraField(index: number, key: keyof ExtraDriverState, val: string) {
    setExtraDrivers((list) =>
      list.map((item, idx) => (idx === index ? { ...item, [key]: val } : item)),
    );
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

    for (let i = 0; i < extraDrivers.length; i++) {
      const drv = extraDrivers[i];
      if (!drv.firstName.trim() || !drv.lastName.trim() || !drv.licenceNumber.trim()) {
        setError(`Please fill in first name, last name, and licence number for Additional driver #${i + 1}.`);
        return;
      }
      if (drv.dob && drv.dob > maxDob) {
        setError(`Additional driver #${i + 1} needs to be at least ${MIN_DRIVER_AGE} years old.`);
        return;
      }
    }

    setError(null);
    startTransition(async () => {
      const res = await updateDriverDetails(
        bookingId,
        driver,
        undefined,
        smsAvailable ? smsOptIn : false,
        extraDrivers,
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      router.push(`/booking/${bookingId}/payment`);
    });
  }

  const safeDays = Math.max(1, days);
  const perDriverTotal = additionalDriverDailyRate * safeDays;

  return (
    <form noValidate onSubmit={submit} className="space-y-6 font-sans">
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

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fog bg-bone/50 px-4 py-3.5">
        <div>
          <p className="text-sm font-semibold text-ink">
            Additional drivers ({formatNZD(additionalDriverDailyRate)}/day each)
          </p>
          <p className="text-xs text-stone">
            Add up to 5 extra drivers ·{" "}
            <span className="font-mono tabular-nums">
              {formatNZD(perDriverTotal)} per driver
            </span>{" "}
            for {safeDays} day{safeDays === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center rounded-xl border border-fog bg-white">
            <button
              type="button"
              aria-label="Decrease additional drivers"
              disabled={updatingCount || extraDrivers.length <= 0}
              onClick={() => handleDriverCountChange(extraDrivers.length - 1)}
              className="px-3 py-1.5 font-mono text-sm font-bold text-ink disabled:opacity-40"
            >
              -
            </button>
            <span
              aria-live="polite"
              className="min-w-[2.5rem] border-x border-fog px-2.5 py-1.5 text-center font-mono text-sm font-semibold tabular-nums text-ink"
            >
              {extraDrivers.length}
            </span>
            <button
              type="button"
              aria-label="Increase additional drivers"
              disabled={updatingCount || extraDrivers.length >= 5}
              onClick={() => handleDriverCountChange(extraDrivers.length + 1)}
              className="px-3 py-1.5 font-mono text-sm font-bold text-ink disabled:opacity-40"
            >
              +
            </button>
          </div>
          {extraDrivers.length > 0 && (
            <span className="rounded-full bg-[#0B3048] px-3 py-1 font-mono text-xs font-semibold tabular-nums text-[#F2F0EA]">
              {formatNZD(perDriverTotal * extraDrivers.length)}
            </span>
          )}
        </div>
      </div>

      {extraDrivers.map((drv, idx) => (
        <fieldset
          key={idx}
          className="rounded-2xl border border-fog bg-bone/35 p-5 sm:p-6"
        >
          <legend className="flex items-center gap-2 rounded-full border border-fog bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ink">
            <span>Additional driver #{idx + 1}</span>
            <button
              type="button"
              onClick={() => handleDriverCountChange(extraDrivers.length - 1)}
              className="ml-1 text-[11px] font-medium normal-case text-rust hover:underline"
            >
              Remove
            </button>
          </legend>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <FormField
              label="First name"
              value={drv.firstName}
              onChange={(v) => updateExtraField(idx, "firstName", v)}
              maxLength={50}
            />
            <FormField
              label="Last name"
              value={drv.lastName}
              onChange={(v) => updateExtraField(idx, "lastName", v)}
              maxLength={50}
            />
            <FormField
              label="Email"
              type="email"
              value={drv.email}
              onChange={(v) => updateExtraField(idx, "email", v)}
            />
            <FormField
              label="Phone"
              type="tel"
              value={drv.phone}
              onChange={(v) => updateExtraField(idx, "phone", v)}
              maxLength={30}
            />

            <div>
              <span className="mb-1.5 block text-xs font-medium text-stone">
                Date of birth <span className="text-stone/70">({MIN_DRIVER_AGE}+)</span>
              </span>
              <DatePicker
                value={drv.dob}
                onChange={(v) => updateExtraField(idx, "dob", v)}
                max={maxDob}
                fallbackViewIso={drv.dob || defaultAdultDob()}
                ariaLabel={`Additional driver ${idx + 1} date of birth`}
                mode="dob"
              />
            </div>

            <FormField
              label="Licence number"
              value={drv.licenceNumber}
              onChange={(v) => updateExtraField(idx, "licenceNumber", v)}
              maxLength={20}
              placeholder="e.g. AB123456"
              minLength={5}
            />

            <FormField
              label="Licence country"
              optional
              value={drv.licenceCountry}
              onChange={(v) => updateExtraField(idx, "licenceCountry", v)}
              maxLength={50}
            />

            <div>
              <span className="mb-1.5 block text-xs font-medium text-stone">Licence class</span>
              <CustomDropdown
                ariaLabel={`Additional driver ${idx + 1} licence class`}
                value={drv.licenceClass}
                onChange={(v) => updateExtraField(idx, "licenceClass", v)}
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
                value={drv.licenceExpiry}
                onChange={(v) => updateExtraField(idx, "licenceExpiry", v)}
                min={minExpiry}
                fallbackViewIso={drv.licenceExpiry || minExpiry}
                ariaLabel={`Additional driver ${idx + 1} licence expiry`}
                mode="pickup"
              />
            </div>

            <FormField
              label="Address line 1"
              optional
              value={drv.address1}
              onChange={(v) => updateExtraField(idx, "address1", v)}
              maxLength={200}
            />
            <FormField
              label="City"
              optional
              value={drv.city}
              onChange={(v) => updateExtraField(idx, "city", v)}
              maxLength={100}
            />
            <FormField
              label="Postcode"
              optional
              value={drv.postcode}
              onChange={(v) => updateExtraField(idx, "postcode", v)}
              maxLength={20}
            />
            <FormField
              label="Country"
              optional
              value={drv.country}
              onChange={(v) => updateExtraField(idx, "country", v)}
              maxLength={50}
            />
          </div>
        </fieldset>
      ))}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-rust/40 bg-gradient-to-r from-rust/10 via-amber-500/10 to-bush/10 px-4 py-3.5 text-sm font-medium text-ink shadow-2xs"
        >
          <p className="font-semibold text-rust">{error}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={pending || updatingCount}
        className="rounded-full bg-[#0B3048] px-6 py-2.5 text-sm font-semibold text-[#F2F0EA] shadow-2xs transition-colors hover:opacity-95 disabled:opacity-60"
      >
        {pending ? "Saving..." : "Continue"}
      </button>
    </form>
  );
}
