"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createManualBooking,
  previewManualBookingPricing,
} from "@/app/(admin)/admin/(shell)/bookings/new/actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";
import { TimePicker } from "@/components/customer/time-picker";
import { formatNZD } from "@/lib/format";

type CategoryOption = {
  id: string;
  name: string;
  slug: string;
  defaultDailyRate: number;
  oneWayEligible: boolean;
};

type Vehicle = {
  id: string;
  rego: string;
  make: string;
  model: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  locationId: string;
};

type Location = { id: string; name: string };

type ExtraOption = {
  id: string;
  name: string;
  description: string | null;
  pricePerDay: number | null;
  flatPrice: number | null;
  applicableCategories: string[];
};

type InsuranceTierOption = {
  id: string;
  name: string;
  pricePerDay: number;
  excess: number;
  bond: number;
  popular: boolean;
};

type PricingPreview = {
  days: number;
  dailyRate: number;
  baseAmount: number;
  lengthDiscount: number;
  insuranceAmount: number;
  extrasAmount: number;
  oneWayFee: number;
  outOfHoursFee: number;
  gstAmount: number;
  total: number;
  breakdown: { label: string; amount: number }[];
};

const PAYMENT_METHOD_OPTIONS: DropdownOption[] = [
  { value: "card", label: "Card" },
  { value: "eftpos", label: "EFTPOS" },
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
];

export type BookingPrefill = {
  quoteId?: string;
  quoteReference?: string;
  categoryId?: string;
  vehicleId?: string;
  pickupLocationId?: string;
  returnLocationId?: string;
  pickupDate?: string;
  pickupTime?: string;
  returnDate?: string;
  returnTime?: string;
  driverName?: string;
  driverEmail?: string;
  driverPhone?: string;
  notes?: string;
};

export function QuickBookingForm({
  categories,
  vehicles,
  locations,
  extras,
  insuranceTiers,
  initialPrefill,
}: {
  categories: CategoryOption[];
  vehicles: Vehicle[];
  locations: Location[];
  extras: ExtraOption[];
  insuranceTiers: InsuranceTierOption[];
  initialPrefill?: BookingPrefill;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const defaultTierId = useMemo(
    () => insuranceTiers.find((t) => t.popular)?.id ?? insuranceTiers[0]?.id ?? "",
    [insuranceTiers],
  );

  const [categoryId, setCategoryId] = useState(initialPrefill?.categoryId || categories[0]?.id || "");
  const [vehicleId, setVehicleId] = useState(initialPrefill?.vehicleId || "");
  const [pickupLocationId, setPickupLocationId] = useState(initialPrefill?.pickupLocationId || locations[0]?.id || "");
  const [returnLocationId, setReturnLocationId] = useState(initialPrefill?.returnLocationId || locations[0]?.id || "");
  const [pickupDate, setPickupDate] = useState(initialPrefill?.pickupDate ?? "");
  const [pickupTime, setPickupTime] = useState(initialPrefill?.pickupTime || "09:00");
  const [returnDate, setReturnDate] = useState(initialPrefill?.returnDate ?? "");
  const [returnTime, setReturnTime] = useState(initialPrefill?.returnTime || "09:00");
  const [insuranceTierId, setInsuranceTierId] = useState(defaultTierId);

  // Driver details
  const [driverName, setDriverName] = useState(initialPrefill?.driverName ?? "");
  const [driverPhone, setDriverPhone] = useState(initialPrefill?.driverPhone ?? "");
  const [driverEmail, setDriverEmail] = useState(initialPrefill?.driverEmail ?? "");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseExpiry, setLicenseExpiry] = useState("");
  const [hasSecondDriver, setHasSecondDriver] = useState(false);
  const [secondDriverName, setSecondDriverName] = useState("");
  const [secondDriverPhone, setSecondDriverPhone] = useState("");
  const [secondDriverEmail, setSecondDriverEmail] = useState("");
  const [secondLicenseNumber, setSecondLicenseNumber] = useState("");
  const [secondLicenseExpiry, setSecondLicenseExpiry] = useState("");

  // Extras & pricing
  const [selectedExtras, setSelectedExtras] = useState<Record<string, number>>({});
  const [pricing, setPricing] = useState<PricingPreview | null>(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState<string | null>(null);

  // Payment details & capture
  const [capturePayment, setCapturePayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cash" | "bank_transfer" | "eftpos">("card");
  const [paymentAmountDollars, setPaymentAmountDollars] = useState("");
  const [paymentAmountTouched, setPaymentAmountTouched] = useState(false);
  const [paymentRef, setPaymentRef] = useState("");

  const [notes, setNotes] = useState(initialPrefill?.notes ?? "");

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? categories[0],
    [categories, categoryId],
  );

  const matchingVehicles = useMemo(
    () => vehicles.filter((v) => v.categoryId === selectedCategory?.id),
    [vehicles, selectedCategory],
  );

  const pickupMatchingVehicles = useMemo(
    () => matchingVehicles.filter((v) => v.locationId === pickupLocationId),
    [matchingVehicles, pickupLocationId],
  );

  const categoryOptions: DropdownOption[] = useMemo(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: `${c.name} - ${formatNZD(c.defaultDailyRate)}/day`,
      })),
    [categories],
  );

  const optionalVehicleOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "Unallocated (assign from queue later)" },
      ...matchingVehicles.map((v) => ({
        value: v.id,
        label: `${v.make} ${v.model} (${v.rego})`,
      })),
    ],
    [matchingVehicles],
  );

  const locationOptions: DropdownOption[] = useMemo(
    () => locations.map((l) => ({ value: l.id, label: l.name })),
    [locations],
  );

  const insuranceOptions: DropdownOption[] = useMemo(
    () =>
      insuranceTiers.map((t) => ({
        value: t.id,
        label: `${t.name} - ${formatNZD(t.pricePerDay)}/day (Bond ${formatNZD(t.bond)})`,
      })),
    [insuranceTiers],
  );

  const selectedTier = useMemo(
    () => insuranceTiers.find((t) => t.id === insuranceTierId) ?? null,
    [insuranceTiers, insuranceTierId],
  );

  const availableExtras = useMemo(() => {
    const filtered = extras.filter(
      (e) => e.name !== "Additional driver" && e.name !== "After-hours pickup / drop-off",
    );
    if (!selectedCategory) return filtered;
    return filtered.filter(
      (e) =>
        e.applicableCategories.length === 0 ||
        e.applicableCategories.includes(selectedCategory.slug),
    );
  }, [extras, selectedCategory]);

  const activeExtrasPayload = useMemo(
    () =>
      Object.entries(selectedExtras)
        .filter(([, qty]) => qty > 0)
        .map(([extraId, quantity]) => ({ extraId, quantity })),
    [selectedExtras],
  );

  useEffect(() => {
    if (!categoryId || !pickupLocationId || !returnLocationId || !pickupDate || !returnDate) {
      setPricing(null);
      setPricingError(null);
      setPricingLoading(false);
      return;
    }
    if (`${returnDate}T${returnTime}` <= `${pickupDate}T${pickupTime}`) {
      setPricing(null);
      setPricingError("Return date and time must be after pickup.");
      setPricingLoading(false);
      return;
    }
    let cancelled = false;
    setPricingLoading(true);
    setPricingError(null);
    const timer = setTimeout(() => {
      previewManualBookingPricing({
        categoryId,
        vehicleId: vehicleId || null,
        pickupLocationId,
        returnLocationId,
        pickupDateIso: pickupDate,
        pickupTime,
        returnDateIso: returnDate,
        returnTime,
        insuranceTierId: insuranceTierId || null,
        hasSecondDriver,
        extras: activeExtrasPayload,
      })
        .then((res) => {
          if (cancelled) return;
          if (res.ok) {
            setPricing(res);
            setPricingError(null);
            if (!paymentAmountTouched) setPaymentAmountDollars((res.total / 100).toFixed(2));
          } else {
            setPricing(null);
            setPricingError(res.error || "Unable to calculate pricing.");
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setPricing(null);
          setPricingError(err instanceof Error ? err.message : "Failed to calculate pricing.");
        })
        .finally(() => {
          if (!cancelled) setPricingLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    categoryId,
    vehicleId,
    pickupLocationId,
    returnLocationId,
    pickupDate,
    pickupTime,
    returnDate,
    returnTime,
    insuranceTierId,
    hasSecondDriver,
    activeExtrasPayload,
  ]);

  function handleCategoryChange(nextCategoryId: string) {
    setCategoryId(nextCategoryId);
    if (vehicleId && !vehicles.some((v) => v.id === vehicleId && v.categoryId === nextCategoryId)) {
      setVehicleId("");
    }
  }

  function toggleExtra(extraId: string, checked: boolean) {
    setSelectedExtras((prev) => {
      const next = { ...prev };
      if (checked) {
        next[extraId] = next[extraId] && next[extraId] > 0 ? next[extraId] : 1;
      } else {
        delete next[extraId];
      }
      return next;
    });
  }

  function updateExtraQty(extraId: string, qty: number) {
    setSelectedExtras((prev) => {
      const next = { ...prev };
      if (qty <= 0) {
        delete next[extraId];
      } else {
        next[extraId] = qty;
      }
      return next;
    });
  }

  const validationError = useMemo(() => {
    if (!categoryId) return "Select a vehicle category.";
    if (!pickupLocationId) return "Select a pickup location.";
    if (!returnLocationId) return "Select a return location.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(pickupDate)) return "Select a pickup date.";
    if (!/^\d{2}:\d{2}$/.test(pickupTime)) return "Select a pickup time.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) return "Select a return date.";
    if (!/^\d{2}:\d{2}$/.test(returnTime)) return "Select a return time.";
    if (`${returnDate}T${returnTime}` <= `${pickupDate}T${pickupTime}`) {
      return "Return date and time must be after pickup.";
    }
    if (!driverName.trim()) return "Enter primary driver full name.";
    if (!driverPhone.trim()) return "Enter primary driver phone number.";
    if (driverEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(driverEmail.trim())) {
      return "Enter a valid driver email address.";
    }
    if (hasSecondDriver && !secondDriverName.trim()) {
      return "Enter second driver name or uncheck second driver.";
    }
    if (capturePayment) {
      const amt = Number(paymentAmountDollars);
      if (!paymentAmountDollars.trim() || !Number.isFinite(amt) || amt <= 0) {
        return "Enter a valid payment amount greater than $0.00.";
      }
    }
    return null;
  }, [
    categoryId,
    pickupLocationId,
    returnLocationId,
    pickupDate,
    pickupTime,
    returnDate,
    returnTime,
    driverName,
    driverPhone,
    driverEmail,
    hasSecondDriver,
    secondDriverName,
    capturePayment,
    paymentAmountDollars,
  ]);

  const isFormValid = validationError === null && !pricingLoading && pricing !== null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isFormValid) {
      setError(validationError ?? "Complete all required fields before creating the booking.");
      return;
    }
    setError(null);

    const parsedAmountCents =
      paymentAmountDollars.trim() !== "" && Number.isFinite(Number(paymentAmountDollars))
        ? Math.round(Number(paymentAmountDollars) * 100)
        : pricing?.total ?? 0;

    startTransition(async () => {
      const res = await createManualBooking({
        customerName: driverName,
        customerEmail: driverEmail,
        customerPhone: driverPhone,
        categoryId,
        vehicleId: vehicleId || null,
        pickupLocationId,
        returnLocationId,
        pickupDateIso: pickupDate,
        pickupTime,
        returnDateIso: returnDate,
        returnTime,
        insuranceTierId: insuranceTierId || null,
        driver: {
          fullName: driverName,
          phone: driverPhone,
          email: driverEmail,
          licenseNumber,
          licenseExpiry,
        },
        hasSecondDriver,
        secondDriver: hasSecondDriver
          ? {
              fullName: secondDriverName,
              phone: secondDriverPhone,
              email: secondDriverEmail,
              licenseNumber: secondLicenseNumber,
              licenseExpiry: secondLicenseExpiry,
            }
          : undefined,
        payment: {
          captureNow: capturePayment,
          method: paymentMethod,
          amountCents: parsedAmountCents,
          referenceNote: paymentRef,
        },
        extras: activeExtrasPayload,
        notesInternal: notes,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/admin/bookings/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6 rounded-2xl border border-fog bg-white p-6 shadow-2xs">
      {/* 1. Category, Optional Vehicle & Rental Schedule */}
      <div className="space-y-4">
        <p className="eyebrow">CATEGORY &amp; DATES</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-medium text-stone">
              Vehicle Category<span className="ml-0.5 text-rust">*</span>
            </span>
            <CustomDropdown
              value={categoryId}
              onChange={handleCategoryChange}
              options={categoryOptions}
              ariaLabel="Vehicle Category"
              placeholder="Select a category"
            />
          </div>

          {selectedCategory && (
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fog bg-bone/70 px-4 py-2.5 text-xs">
              <div>
                <span className="font-semibold text-ink">{selectedCategory.name}</span>
                <span className="ml-2 text-stone">
                  {pickupMatchingVehicles.length} at pickup branch · {matchingVehicles.length} total in category
                </span>
              </div>
              <div className="price-mono text-sm font-semibold text-ink">
                {formatNZD(selectedCategory.defaultDailyRate)}{" "}
                <span className="text-xs font-normal text-stone">/ day</span>
              </div>
            </div>
          )}

          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-medium text-stone">
              Assign vehicle now (optional)
            </span>
            <CustomDropdown
              value={vehicleId}
              onChange={setVehicleId}
              options={optionalVehicleOptions}
              ariaLabel="Assign vehicle now"
              placeholder="Unallocated (assign from queue later)"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Pickup location<span className="ml-0.5 text-rust">*</span></span>
            <CustomDropdown
              value={pickupLocationId}
              onChange={setPickupLocationId}
              options={locationOptions}
              ariaLabel="Pickup location"
              showLocationPin
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Return location<span className="ml-0.5 text-rust">*</span></span>
            <CustomDropdown
              value={returnLocationId}
              onChange={setReturnLocationId}
              options={locationOptions}
              ariaLabel="Return location"
              showLocationPin
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Pickup date<span className="ml-0.5 text-rust">*</span></span>
            <DatePicker
              value={pickupDate}
              onChange={setPickupDate}
              mode="pickup"
              ariaLabel="Pickup date"
              placeholder="Select pickup date"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Pickup time<span className="ml-0.5 text-rust">*</span></span>
            <TimePicker
              value={pickupTime}
              onChange={setPickupTime}
              ariaLabel="Pickup time"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Return date<span className="ml-0.5 text-rust">*</span></span>
            <DatePicker
              value={returnDate}
              onChange={setReturnDate}
              mode="return"
              rangeStartIso={pickupDate || undefined}
              fallbackViewIso={pickupDate || undefined}
              ariaLabel="Return date"
              placeholder="Select return date"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Return time<span className="ml-0.5 text-rust">*</span></span>
            <TimePicker
              value={returnTime}
              onChange={setReturnTime}
              ariaLabel="Return time"
            />
          </div>
        </div>
      </div>

      {/* 2. Insurance Cover */}
      {insuranceTiers.length > 0 && (
        <div className="space-y-3 border-t border-fog pt-5">
          <p className="eyebrow">INSURANCE COVER</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-stone">Cover tier</span>
              <CustomDropdown
                value={insuranceTierId}
                onChange={setInsuranceTierId}
                options={insuranceOptions}
                ariaLabel="Cover tier"
                placeholder="Select cover tier"
              />
            </div>
            {selectedTier && (
              <div className="rounded-xl border border-fog bg-bone/60 px-3.5 py-2.5 text-xs text-stone">
                Excess: <span className="font-semibold text-ink">{formatNZD(selectedTier.excess)}</span> · Bond:{" "}
                <span className="font-semibold text-ink">{formatNZD(selectedTier.bond)}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Driver Details */}
      <div className="space-y-4 border-t border-fog pt-5">
        <p className="eyebrow">PRIMARY DRIVER DETAILS</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <F label="Full name *" value={driverName} onChange={setDriverName} required />
          <F label="Phone *" value={driverPhone} onChange={setDriverPhone} required />
          <F label="Email" value={driverEmail} onChange={setDriverEmail} type="email" />
          <F label="Driver licence number" value={licenseNumber} onChange={setLicenseNumber} />
          <div className="sm:col-span-2 sm:max-w-xs">
            <span className="mb-1.5 block text-xs font-medium text-stone">Licence expiry date</span>
            <DatePicker
              value={licenseExpiry}
              onChange={setLicenseExpiry}
              mode="dob"
              ariaLabel="Licence expiry date"
              placeholder="Select expiry date"
            />
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-ink">
          <input
            type="checkbox"
            checked={hasSecondDriver}
            onChange={(e) => setHasSecondDriver(e.target.checked)}
            className="rounded-xs border-stone"
          />
          <span>Add additional / second driver ($10/day)</span>
        </label>

        {hasSecondDriver && (
          <div className="grid gap-3 rounded-xl border border-fog bg-bone/50 p-4 sm:grid-cols-2">
            <F label="Second driver name *" value={secondDriverName} onChange={setSecondDriverName} required />
            <F label="Second driver phone" value={secondDriverPhone} onChange={setSecondDriverPhone} />
            <F label="Second driver email" value={secondDriverEmail} onChange={setSecondDriverEmail} type="email" />
            <F label="Second driver licence #" value={secondLicenseNumber} onChange={setSecondLicenseNumber} />
            <div className="sm:col-span-2 sm:max-w-xs">
              <span className="mb-1.5 block text-xs font-medium text-stone">Second driver licence expiry</span>
              <DatePicker
                value={secondLicenseExpiry}
                onChange={setSecondLicenseExpiry}
                mode="dob"
                ariaLabel="Second driver licence expiry"
                placeholder="Select expiry date"
              />
            </div>
          </div>
        )}
      </div>

      {/* 4. Add-ons & Extras */}
      {availableExtras.length > 0 && (
        <div className="space-y-2 border-t border-fog pt-5">
          <p className="eyebrow">ADD-ONS &amp; EXTRAS</p>
          <div className="divide-y divide-fog rounded-xl border border-fog bg-bone/40">
            {availableExtras.map((extra) => {
              const qty = selectedExtras[extra.id] ?? 0;
              const checked = qty > 0;
              const rateLabel = extra.flatPrice
                ? `${formatNZD(extra.flatPrice)} flat`
                : `${formatNZD(extra.pricePerDay ?? 0)} / day`;
              return (
                <div
                  key={extra.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => toggleExtra(extra.id, e.target.checked)}
                      className="mt-0.5 rounded-xs border-stone"
                    />
                    <span>
                      <span className="font-medium text-ink">{extra.name}</span>
                      <span className="ml-2 price-mono text-xs text-stone">({rateLabel})</span>
                      {extra.description && (
                        <span className="block text-xs text-stone">{extra.description}</span>
                      )}
                    </span>
                  </label>
                  {checked && (
                    <label className="flex items-center gap-1.5 text-xs text-stone">
                      <span>Qty</span>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={qty}
                        onChange={(e) => updateExtraQty(extra.id, parseInt(e.target.value || "1", 10))}
                        className="w-16 rounded-lg border border-fog bg-white px-2 py-1 text-right price-mono text-xs text-ink"
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Rate Summary */}
      <div className="space-y-2 rounded-xl border border-fog bg-bone/60 p-4">
        <div className="flex items-center justify-between">
          <p className="eyebrow">AUTO-CALCULATED RATE SUMMARY</p>
          {pricingLoading && <span className="text-xs text-stone">Calculating…</span>}
          {!pricingLoading && pricingError && <span className="text-xs text-error">{pricingError}</span>}
        </div>
        {!pricing ? (
          <p className="text-xs text-stone">
            Daily rate:{" "}
            <span className="price-mono font-medium text-ink">
              {selectedCategory ? formatNZD(selectedCategory.defaultDailyRate) : "-"}
            </span>
            . Select pickup and return dates to auto-calculate total.
          </p>
        ) : (
          <div className="space-y-1.5 text-sm">
            {pricing.breakdown.map((line, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <span className="text-stone">{line.label}</span>
                <span className={`price-mono ${line.amount < 0 ? "text-success" : "text-ink"}`}>
                  {line.amount < 0 ? `-${formatNZD(Math.abs(line.amount))}` : formatNZD(line.amount)}
                </span>
              </div>
            ))}
            <div className="mt-2 flex items-center justify-between border-t border-fog pt-2 font-medium text-ink">
              <span>Total ({pricing.days} day{pricing.days === 1 ? "" : "s"})</span>
              <span className="price-mono text-base font-semibold text-rust">{formatNZD(pricing.total)}</span>
            </div>
            <p className="text-[11px] text-stone">Includes GST ({formatNZD(pricing.gstAmount)}).</p>
          </div>
        )}
      </div>

      {/* 6. Payment Details & Capture */}
      <div className="space-y-4 border-t border-fog pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow">PAYMENT DETAILS &amp; CAPTURE</p>
          <div className="inline-flex items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={capturePayment}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setCapturePayment(checked);
                  if (checked && pricing && paymentAmountDollars === "") {
                    setPaymentAmountDollars((pricing.total / 100).toFixed(2));
                  }
                }}
                className="rounded-xs border-stone"
              />
              <span>Capture payment now</span>
            </label>
            <span className="group relative inline-flex items-center">
              <button
                type="button"
                aria-label="About Capture payment now"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-stone/50 bg-bone text-[10px] font-bold text-stone transition-colors hover:border-ink hover:text-ink focus:border-ink focus:text-ink focus:outline-none"
              >
                ?
              </button>
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute right-0 bottom-full z-30 mb-2 w-72 rounded-xl border border-fog bg-ink p-3 text-[11px] font-normal leading-relaxed text-bone opacity-0 shadow-lg transition-all group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
              >
                Records a payment already collected offline (in-branch EFTPOS, cash, bank transfer, or external card terminal). It does not process a live Stripe card charge. Leave unchecked to create an unpaid booking and collect later.
              </span>
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-stone">Payment method</span>
            <CustomDropdown
              value={paymentMethod}
              onChange={(v) =>
                setPaymentMethod(v as "card" | "cash" | "bank_transfer" | "eftpos")
              }
              options={PAYMENT_METHOD_OPTIONS}
              ariaLabel="Payment method"
            />
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-stone">Amount to capture (NZD $){capturePayment ? " *" : ""}</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={paymentAmountDollars}
              onChange={(e) => { setPaymentAmountTouched(true); setPaymentAmountDollars(e.target.value); }}
              placeholder={pricing ? (pricing.total / 100).toFixed(2) : "0.00"}
              disabled={!capturePayment}
              className="w-full rounded-xl border border-fog bg-bone px-3 py-2 text-sm price-mono disabled:opacity-50"
            />
          </label>

          <F
            label="Receipt / transaction ref"
            value={paymentRef}
            onChange={setPaymentRef}
          />
        </div>
      </div>

      {/* 7. Internal Notes & Submit */}
      <div className="space-y-2 border-t border-fog pt-5">
        <p className="eyebrow">INTERNAL NOTES</p>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Internal notes (staff only)"
          className="w-full rounded-xl border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>

      {error && (
        <p className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs text-error">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending || !isFormValid}
          className="rounded-full bg-rust px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending
            ? "Creating..."
            : capturePayment
              ? `Create & capture payment (${pricing ? formatNZD(Math.round(Number(paymentAmountDollars || pricing.total / 100) * 100)) : ""})`
              : pricing
                ? `Create booking (${formatNZD(pricing.total)})`
                : "Create booking"}
        </button>
        <p className="text-xs text-stone">
          {validationError
            ? validationError
            : "Creates a Confirmed category booking with calculated rates, cover, driver records, and optional payment capture."}
        </p>
      </div>
    </form>
  );
}

function F({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  const hasAsterisk = label.endsWith(" *");
  const baseLabel = hasAsterisk ? label.slice(0, -2) : label;
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-stone">
        {baseLabel}
        {hasAsterisk && <span className="ml-0.5 text-rust">*</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full rounded-xl border border-fog bg-bone px-3 py-2 text-sm"
      />
    </label>
  );
}
