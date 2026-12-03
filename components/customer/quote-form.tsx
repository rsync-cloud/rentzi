"use client";

import { useActionState, useMemo, useState } from "react";
import { submitQuote, type QuoteState } from "@/app/(customer)/quote/actions";
import { DatePicker } from "@/components/customer/date-picker";
import { TimePicker } from "@/components/customer/time-picker";
import { CustomDropdown } from "@/components/customer/custom-dropdown";
import { formatNZD } from "@/lib/format";

type CategoryOption = { slug: string; name: string; defaultDailyRate: number };
type Tier = { minDays: number; type: "Fixed" | "Percent"; value: number };
type DayKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
type HoursMap = Record<DayKey, [string, string]>;
type BusinessHoursMap = Record<string, HoursMap>;

const DAY_KEYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function checkOohForDateTime(
  dateIso: string,
  timeHM: string,
  locationHours: HoursMap | undefined,
): { isOoh: boolean; rangeLabel: string | null } {
  if (!dateIso || !timeHM || !locationHours) return { isOoh: false, rangeLabel: null };
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return { isOoh: false, rangeLabel: null };
  const dayKey = DAY_KEYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const range = locationHours[dayKey];
  if (!range) return { isOoh: true, rangeLabel: "Closed" };
  const isOoh = timeHM < range[0] || timeHM >= range[1];
  return { isOoh, rangeLabel: `${range[0]}–${range[1]}` };
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function QuoteForm({
  categories,
  lengthTiers,
  businessHours = {},
  outOfHoursFeeCents = 5000,
}: {
  categories: CategoryOption[];
  lengthTiers: Tier[];
  businessHours?: BusinessHoursMap;
  outOfHoursFeeCents?: number;
}) {
  const [state, formAction, pending] = useActionState<QuoteState, FormData>(
    submitQuote,
    null,
  );

  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnTime, setReturnTime] = useState("09:00");
  const [pickupLocation, setPickupLocation] = useState("Auckland");
  const [returnLocation, setReturnLocation] = useState("Auckland");
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug ?? "");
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

  const category = categories.find((c) => c.slug === categorySlug);
  const days = (() => {
    if (!pickupDate || !returnDate) return 0;
    const d1 = new Date(`${pickupDate}T${pickupTime}:00Z`).getTime();
    const d2 = new Date(`${returnDate}T${returnTime}:00Z`).getTime();
    if (d2 <= d1) return 0;
    return Math.max(1, Math.ceil((d2 - d1) / 86_400_000));
  })();

  const estimate = useMemo(() => {
    if (!category || days <= 0) return null;
    const base = category.defaultDailyRate * days;

    let discountAmount = 0;
    let discountLabel: string | null = null;
    const applicable = [...lengthTiers]
      .filter((t) => days >= t.minDays)
      .sort((a, b) => b.minDays - a.minDays);
    if (applicable.length > 0) {
      const tier = applicable[0];
      discountAmount =
        tier.type === "Percent"
          ? Math.round((base * tier.value) / 100)
          : Math.min(tier.value, base);
      if (discountAmount > 0) {
        discountLabel =
          tier.type === "Percent"
            ? `Length discount (${tier.value}% for ${tier.minDays}+ days)`
            : `Length discount ($${(tier.value / 100).toFixed(2)})`;
      }
    }

    const differentReturnFee = pickupLocation !== returnLocation ? 7500 : 0;
    const pickupCheck = checkOohForDateTime(pickupDate, pickupTime, businessHours[pickupLocation]);
    const returnCheck = checkOohForDateTime(returnDate, returnTime, businessHours[returnLocation]);
    const oohEvents = (pickupCheck.isOoh ? 1 : 0) + (returnCheck.isOoh ? 1 : 0);
    const outOfHoursFee = oohEvents * outOfHoursFeeCents;
    const subtotal = base - discountAmount + differentReturnFee + outOfHoursFee;
    const gst = Math.round((subtotal * 0.15) / 1.15);

    return {
      base,
      discountAmount,
      discountLabel,
      differentReturnFee,
      outOfHoursFee,
      pickupCheck,
      returnCheck,
      subtotal,
      gst,
    };
  }, [
    category,
    days,
    lengthTiers,
    pickupLocation,
    returnLocation,
    pickupDate,
    pickupTime,
    returnDate,
    returnTime,
    businessHours,
    outOfHoursFeeCents,
  ]);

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
        const emailVal = String(fd.get("email") ?? "").trim();
        const phoneVal = String(fd.get("phone") ?? "").trim();
        const errs: Record<string, string> = {};

        if (!fullNameVal) errs.fullName = "Your name is required.";
        if (!emailVal) errs.email = "Email is required.";
        else if (!isValidEmail(emailVal)) {
          errs.email = "Enter a valid email address (e.g. name@example.com).";
        }
        if (!phoneVal) errs.phone = "Phone number is required.";
        else if (phoneVal.replace(/\D/g, "").length < 7) {
          errs.phone = "Enter a valid phone number (at least 7 digits).";
        }
        if (!pickupDate) errs.pickupDate = "Pickup date is required.";
        if (!returnDate) errs.returnDate = "Return date is required.";
        else if (pickupDate && returnDate < pickupDate) {
          errs.returnDate = "Return date cannot be earlier than pickup date.";
        }
        if (!categorySlug) errs.categorySlug = "Select a vehicle category.";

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
      <input type="hidden" name="pickupDate" value={pickupDate} />
      <input type="hidden" name="returnDate" value={returnDate} />
      <input type="hidden" name="pickupTime" value={pickupTime} />
      <input type="hidden" name="returnTime" value={returnTime} />

      <div>
        <label htmlFor="quote-fullName" className="mb-1.5 block text-xs font-medium text-stone">
          Your name <span className="text-rust">*</span>
        </label>
        <input
          id="quote-fullName"
          name="fullName"
          required
          maxLength={100}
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

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="quote-email" className="mb-1.5 block text-xs font-medium text-stone">
            Email <span className="text-rust">*</span>
          </label>
          <input
            id="quote-email"
            name="email"
            type="email"
            required
            maxLength={255}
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
          <label htmlFor="quote-phone" className="mb-1.5 block text-xs font-medium text-stone">
            Phone <span className="text-rust">*</span>
          </label>
          <input
            id="quote-phone"
            name="phone"
            type="tel"
            required
            maxLength={30}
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
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">
            Pickup location <span className="text-rust">*</span>
          </span>
          <CustomDropdown
            name="pickupLocation"
            ariaLabel="Pickup location"
            value={pickupLocation}
            onChange={setPickupLocation}
            showLocationPin
            options={[
              { value: "Auckland", label: "Auckland" },
              { value: "Hamilton", label: "Hamilton" },
            ]}
          />
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">
            Return location <span className="text-rust">*</span>
          </span>
          <CustomDropdown
            name="returnLocation"
            ariaLabel="Return location"
            value={returnLocation}
            onChange={setReturnLocation}
            showLocationPin
            options={[
              { value: "Auckland", label: "Auckland" },
              { value: "Hamilton", label: "Hamilton" },
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.35fr_1fr]">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">
            Pickup date (NZ) <span className="text-rust">*</span>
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
            Pickup time <span className="text-rust">*</span>
          </span>
          <TimePicker
            value={pickupTime}
            onChange={setPickupTime}
            ariaLabel="Pickup time"
            align="right"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.35fr_1fr]">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">
            Return date (NZ) <span className="text-rust">*</span>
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
        <div>
          <span className="mb-1.5 block text-xs font-medium text-stone">
            Return time <span className="text-rust">*</span>
          </span>
          <TimePicker
            value={returnTime}
            onChange={setReturnTime}
            ariaLabel="Return time"
            align="right"
          />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-stone">
          Category <span className="text-rust">*</span>
        </span>
        <CustomDropdown
          name="categorySlug"
          ariaLabel="Category"
          value={categorySlug}
          hasError={Boolean(fieldErrors.categorySlug)}
          onChange={(val) => {
            clearField("categorySlug");
            setCategorySlug(val);
          }}
          options={categories.map((c) => ({ value: c.slug, label: c.name }))}
        />
        {fieldErrors.categorySlug && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.categorySlug}
          </p>
        )}
      </div>

      {estimate && (
        <div className="rounded-xl border border-bush/30 bg-bush/5 p-4 text-sm">
          <p className="eyebrow text-rust">ESTIMATE</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-xs text-stone">
              <span>
                Base rate &times; {days} {days === 1 ? "day" : "days"}
              </span>
              <span className="price-mono font-medium text-ink">
                {formatNZD(estimate.base)}
              </span>
            </div>
            {estimate.discountAmount > 0 && estimate.discountLabel && (
              <div className="flex justify-between text-xs text-success">
                <span>{estimate.discountLabel}</span>
                <span className="price-mono font-medium">
                  &minus;{formatNZD(estimate.discountAmount)}
                </span>
              </div>
            )}
            {estimate.differentReturnFee > 0 && (
              <div className="flex justify-between text-xs text-stone">
                <span>Different Return Location fee</span>
                <span className="price-mono font-medium text-ink">
                  {formatNZD(estimate.differentReturnFee)}
                </span>
              </div>
            )}
            {estimate.outOfHoursFee > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-amber-900">
                  <span>Out-of-hours pickup/return fee</span>
                  <span className="price-mono font-medium">
                    {formatNZD(estimate.outOfHoursFee)}
                  </span>
                </div>
                <p className="text-[11px] text-stone">
                  {estimate.pickupCheck.isOoh &&
                    `Pickup at ${pickupLocation} (${pickupTime}) is outside branch hours${estimate.pickupCheck.rangeLabel ? ` (${estimate.pickupCheck.rangeLabel})` : ""}. `}
                  {estimate.returnCheck.isOoh &&
                    `Return at ${returnLocation} (${returnTime}) is outside branch hours${estimate.returnCheck.rangeLabel ? ` (${estimate.returnCheck.rangeLabel})` : ""}.`}
                </p>
              </div>
            )}
            <div className="mt-1.5 flex items-baseline justify-between border-t border-bush/20 pt-2 text-sm">
              <span className="font-semibold text-ink">Estimated total</span>
              <span className="price-mono text-lg font-semibold text-rust">
                {formatNZD(estimate.subtotal)}
              </span>
            </div>
            <p className="price-mono text-[11px] text-stone">
              GST included &middot; {formatNZD(estimate.gst)}
            </p>
          </div>
          <p className="mt-2 text-[11px] text-stone">
            Estimate based on category rate. Extras and cover are quoted at booking.
          </p>
        </div>
      )}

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
        {pending ? "Generating quote..." : "Email me this quote"}
      </button>

      <p className="text-[11px] leading-relaxed text-stone">
        A PDF quote will be emailed to you. Valid for 7 days. No payment required.
      </p>
    </form>
  );
}
