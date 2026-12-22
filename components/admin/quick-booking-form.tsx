"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createManualBooking,
  previewManualBookingPricing,
} from "@/app/(admin)/admin/(shell)/bookings/new/actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { TripleDatePicker } from "@/components/admin/triple-date-picker";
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
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-700">
        {label.replace(/\s*\*\s*$/, "")}
        {required && <span className="ml-0.5 text-red-700">*</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="h-10 w-full rounded-xl border border-slate-300/90 bg-white px-3 text-sm text-[#0B3048] shadow-xs outline-none transition-colors focus:border-[#0B3048] focus:ring-2 focus:ring-[#0B3048]/15"
      />
    </label>
  );
}

export function QuickBookingForm({
  categories,
  vehicles,
  locations,
  additionalDriverDailyRateCents = 0,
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
  additionalDriverDailyRateCents?: number;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const todayNz = useMemo(
    () =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Pacific/Auckland",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
    [],
  );
  const maxDobNz = useMemo(() => {
    const [y, m, d] = todayNz.split("-").map(Number);
    if (!y || !m || !d) return undefined;
    const clampedDay = Math.min(d, new Date(y - 18, m, 0).getDate());
    return `${y - 18}-${String(m).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
  }, [todayNz]);

  const defaultTierId = useMemo(
    () => insuranceTiers.find((t) => t.popular)?.id ?? insuranceTiers[0]?.id ?? "",
    [insuranceTiers],
  );

  const [categoryId, setCategoryId] = useState(initialPrefill?.categoryId ?? categories[0]?.id ?? "");
  const [pickupLocationId, setPickupLocationId] = useState(
    initialPrefill?.pickupLocationId ?? locations[0]?.id ?? "",
  );
  const [returnLocationId, setReturnLocationId] = useState(
    initialPrefill?.returnLocationId ?? locations[0]?.id ?? "",
  );
  const [pickupDate, setPickupDate] = useState(initialPrefill?.pickupDate ?? "");
  const [pickupTime, setPickupTime] = useState(initialPrefill?.pickupTime ?? "09:00");
  const [returnDate, setReturnDate] = useState(initialPrefill?.returnDate ?? "");
  const [returnTime, setReturnTime] = useState(initialPrefill?.returnTime ?? "09:00");
  const [insuranceTierId, setInsuranceTierId] = useState(defaultTierId);

  // Primary driver (matches Step 2 + /admin/bookings/[id] reader)
  const [driverFirstName, setDriverFirstName] = useState("");
  const [driverLastName, setDriverLastName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [driverEmail, setDriverEmail] = useState("");
  const [driverDob, setDriverDob] = useState("");
  const [licenceNumber, setLicenceNumber] = useState("");
  const [licenceExpiry, setLicenceExpiry] = useState("");
  const [licenceCountry, setLicenceCountry] = useState("NZ");
  const [licenceClass, setLicenceClass] = useState("");
  const [driverAddress1, setDriverAddress1] = useState("");
  const [driverAddress2, setDriverAddress2] = useState("");
  const [driverCity, setDriverCity] = useState("");
  const [driverPostcode, setDriverPostcode] = useState("");

  // Additional drivers stepper (stable IDs, zero off-by-one)
  const [extraDrivers, setExtraDrivers] = useState<
    Array<{
      id: string;
      firstName: string;
      lastName: string;
      phone: string;
      email: string;
      licenceNumber: string;
      licenceExpiry: string;
      licenceCountry: string;
      address1: string;
      city: string;
    }>
  >([]);

  const [extraQuantities, setExtraQuantities] = useState<Record<string, number>>({});
  const [capturePayment, setCapturePayment] = useState(false);
  const [paymentMode, setPaymentMode] = useState<
    "later" | "offline_pos" | "cash" | "bank_transfer" | "manual_adjustment"
  >("later");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cash" | "bank_transfer" | "eftpos">("eftpos");
  const [paymentAmountDollars, setPaymentAmountDollars] = useState("");
  const [paymentAmountTouched, setPaymentAmountTouched] = useState(false);
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState(initialPrefill?.notes ?? "");

  const [pricing, setPricing] = useState<Extract<Awaited<ReturnType<typeof previewManualBookingPricing>>, { ok: true }> | null>(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId],
  );
  const selectedTier = useMemo(
    () => insuranceTiers.find((t) => t.id === insuranceTierId) ?? null,
    [insuranceTiers, insuranceTierId],
  );
  const matchingVehicles = useMemo(
    () => vehicles.filter((v) => v.categoryId === categoryId),
    [vehicles, categoryId],
  );
  const pickupMatchingVehicles = useMemo(
    () => matchingVehicles.filter((v) => v.locationId === pickupLocationId),
    [matchingVehicles, pickupLocationId],
  );

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.id, label: c.name })),
    [categories],
  );
  const locationOptions = useMemo(
    () => locations.map((l) => ({ value: l.id, label: l.name })),
    [locations],
  );
  const insuranceOptions = useMemo(
    () => insuranceTiers.map((t) => ({ value: t.id, label: t.name })),
    [insuranceTiers],
  );

  const activeExtrasPayload = useMemo(
    () =>
      extras
        .map((e) => ({ extraId: e.id, quantity: extraQuantities[e.id] ?? 0 }))
        .filter((x) => x.quantity > 0),
    [extras, extraQuantities],
  );

  useEffect(() => {
    if (
      !categoryId ||
      !pickupLocationId ||
      !returnLocationId ||
      !/^\d{4}-\d{2}-\d{2}$/.test(pickupDate) ||
      !/^\d{2}:\d{2}$/.test(pickupTime) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(returnDate) ||
      !/^\d{2}:\d{2}$/.test(returnTime)
    ) {
      setPricing(null);
      setPricingError(null);
      return;
    }

    let cancelled = false;
    setPricingLoading(true);
    previewManualBookingPricing({
      categoryId,
      pickupLocationId,
      returnLocationId,
      pickupDateIso: pickupDate,
      pickupTime,
      returnDateIso: returnDate,
      returnTime,
      insuranceTierId: insuranceTierId || null,
      hasSecondDriver: extraDrivers.length > 0,
      additionalDriverCount: extraDrivers.length,
      extras: activeExtrasPayload,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setPricing(res);
          setPricingError(null);
          if (!paymentAmountTouched) {
            setPaymentAmountDollars((res.total / 100).toFixed(2));
          }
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

    return () => {
      cancelled = true;
    };
  }, [
    categoryId,
    pickupLocationId,
    returnLocationId,
    pickupDate,
    pickupTime,
    returnDate,
    returnTime,
    insuranceTierId,
    extraDrivers.length,
    activeExtrasPayload,
    paymentAmountTouched,
  ]);

  const step1Error = useMemo(() => {
    if (!categoryId) return "Select a vehicle category.";
    if (!pickupLocationId) return "Select a pickup location.";
    if (!returnLocationId) return "Select a return location.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(pickupDate)) return "Select a pickup date.";
    if (pickupDate < todayNz) return "Pickup date cannot be in the past.";
    if (!/^\d{2}:\d{2}$/.test(pickupTime)) return "Select a pickup time.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) return "Select a return date.";
    if (!/^\d{2}:\d{2}$/.test(returnTime)) return "Select a return time.";
    if (`${returnDate}T${returnTime}` <= `${pickupDate}T${pickupTime}`) {
      return "Return date and time must be after pickup.";
    }
    return null;
  }, [categoryId, pickupLocationId, returnLocationId, pickupDate, todayNz, pickupTime, returnDate, returnTime]);

  const step2Error = useMemo(() => {
    if (!driverFirstName.trim()) return "Enter primary driver first name.";
    if (!driverLastName.trim()) return "Enter primary driver last name.";
    if (!driverPhone.trim()) return "Enter primary driver phone number.";
    if (!/^[+\d][\d\s()-]{5,24}$/.test(driverPhone.trim()) || driverPhone.replace(/\D/g, "").length < 6) {
      return "Enter a valid primary driver phone number (digits, spaces, +, -, ()).";
    }
    if (!driverEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(driverEmail.trim())) {
      return "Enter a valid primary driver email address.";
    }
    if (!driverDob.trim()) return "Select primary driver date of birth.";
    if (maxDobNz && driverDob > maxDobNz) return "Primary driver must be at least 18 years old.";
    if (!licenceNumber.trim()) return "Enter primary driver licence number.";
    if (!/^[A-Za-z0-9][A-Za-z0-9\s-]{3,24}$/.test(licenceNumber.trim())) {
      return "Enter a valid primary driver licence number (min 4 letters/digits).";
    }
    if (!licenceExpiry.trim()) return "Select primary driver licence expiry date.";
    if (licenceExpiry < todayNz) return "Primary driver licence expiry cannot be in the past.";

    for (let i = 0; i < extraDrivers.length; i++) {
      const d = extraDrivers[i];
      if (!d.firstName.trim()) return `Enter first name for Additional driver ${i + 1}.`;
      if (!d.lastName.trim()) return `Enter last name for Additional driver ${i + 1}.`;
      if (!d.phone.trim()) return `Enter phone number for Additional driver ${i + 1}.`;
      if (!/^[+\d][\d\s()-]{5,24}$/.test(d.phone.trim()) || d.phone.replace(/\D/g, "").length < 6) {
        return `Enter a valid phone number for Additional driver ${i + 1}.`;
      }
      if (!d.licenceNumber.trim()) return `Enter licence number for Additional driver ${i + 1}.`;
      if (!/^[A-Za-z0-9][A-Za-z0-9\s-]{3,24}$/.test(d.licenceNumber.trim())) {
        return `Enter a valid licence number for Additional driver ${i + 1}.`;
      }
      if (!d.licenceExpiry.trim()) return `Select licence expiry date for Additional driver ${i + 1}.`;
      if (d.licenceExpiry < todayNz) return `Licence expiry for Additional driver ${i + 1} cannot be in the past.`;
    }
    return null;
  }, [
    driverFirstName,
    driverLastName,
    driverPhone,
    driverEmail,
    driverDob,
    licenceNumber,
    licenceExpiry,
    extraDrivers,
    maxDobNz,
    todayNz,
  ]);

  const step3Error = useMemo(() => {
    if (!capturePayment) return null;
    const amt = Number(paymentAmountDollars);
    if (!paymentAmountDollars.trim() || !Number.isFinite(amt) || amt <= 0) {
      return "Enter a valid payment amount greater than $0.00.";
    }
    return null;
  }, [capturePayment, paymentAmountDollars]);

  const activeValidationError = step === 1 ? step1Error : step === 2 ? step2Error : (step1Error || step2Error || step3Error);

  function addExtraDriver() {
    setExtraDrivers((prev) => [
      ...prev,
      {
        id: `drv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        firstName: "",
        lastName: "",
        phone: "",
        email: "",
        licenceNumber: "",
        licenceExpiry: "",
        licenceCountry: "NZ",
        address1: "",
        city: "",
      },
    ]);
    setError(null);
  }

  function removeExtraDriver() {
    setExtraDrivers((prev) => prev.slice(0, -1));
    setError(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (step !== 3) return;
    setError(null);
    if (step1Error) {
      setStep(1);
      setError(step1Error);
      return;
    }
    if (step2Error) {
      setStep(2);
      setError(step2Error);
      return;
    }
    if (step3Error) {
      setError(step3Error);
      return;
    }

    const primaryFullName = `${driverFirstName.trim()} ${driverLastName.trim()}`.trim();
    const firstExtra = extraDrivers[0] ?? null;
    const parsedAmountCents =
      paymentAmountDollars.trim() !== "" && Number.isFinite(Number(paymentAmountDollars))
        ? Math.round(Number(paymentAmountDollars) * 100)
        : undefined;

    startTransition(async () => {
      const res = await createManualBooking({
        customerName: primaryFullName,
        customerEmail: driverEmail.trim(),
        customerPhone: driverPhone.trim(),
        categoryId,
        vehicleId: null,
        pickupLocationId,
        returnLocationId,
        pickupDateIso: pickupDate,
        pickupTime,
        returnDateIso: returnDate,
        returnTime,
        insuranceTierId: insuranceTierId || null,
        driver: {
          fullName: primaryFullName,
          phone: driverPhone.trim(),
          email: driverEmail.trim(),
          licenseNumber: licenceNumber.trim(),
          licenseExpiry: licenceExpiry,
        },
        hasSecondDriver: extraDrivers.length > 0,
        additionalDriverCount: extraDrivers.length,
        primaryDriverExtra: {
          dob: driverDob || null,
          licenceCountry: licenceCountry.trim() || "NZ",
          licenceClass: licenceClass.trim() || null,
          address1: driverAddress1.trim() || null,
          city: driverCity.trim() || null,
          postcode: driverPostcode.trim() || null,
        },
        additionalDrivers: extraDrivers.map((d) => ({
          firstName: d.firstName.trim(),
          lastName: d.lastName.trim(),
          fullName: `${d.firstName.trim()} ${d.lastName.trim()}`.trim(),
          phone: d.phone.trim(),
          email: d.email.trim() || undefined,
          licenceNumber: d.licenceNumber.trim(),
          licenceExpiry: d.licenceExpiry || undefined,
          licenceCountry: d.licenceCountry.trim() || "NZ",
          address1: d.address1.trim() || undefined,
          city: d.city.trim() || undefined,
        })),
        secondDriver: firstExtra
          ? {
              fullName: `${firstExtra.firstName.trim()} ${firstExtra.lastName.trim()}`.trim(),
              phone: firstExtra.phone.trim(),
              email: firstExtra.email.trim(),
              licenseNumber: firstExtra.licenceNumber.trim(),
              licenseExpiry: firstExtra.licenceExpiry,
            }
          : undefined,
        paymentMode,
        paymentReference: paymentReference.trim() || null,
        payment: capturePayment
          ? {
              captureNow: true,
              amountCents: parsedAmountCents ?? 0,
              method: paymentMethod,
            }
          : undefined,
        extras: activeExtrasPayload,
        notesInternal: [
          notes.trim(),
          `Payment mode: ${capturePayment ? paymentMode : "later"}`,
          paymentReference.trim() ? `Payment ref: ${paymentReference.trim()}` : "",
        ]
          .filter(Boolean)
          .join(" | ") || undefined,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/admin/bookings/${res.id}?allocate=1`);
      router.refresh();
    });
  }

  const neumorphicCard =
    "rounded-3xl border border-slate-300/90 bg-[#eef1f5] p-6 shadow-[8px_8px_20px_rgba(15,23,42,0.08),-8px_-8px_20px_rgba(255,255,255,0.95)]";
  const neumorphicInset =
    "rounded-2xl border border-slate-300/90 bg-[#eef1f5] shadow-[inset_2px_2px_6px_rgba(15,23,42,0.07),inset_-2px_-2px_6px_rgba(255,255,255,0.92)]";

  return (
    <form onSubmit={submit} className={`space-y-6 ${neumorphicCard}`}>
      {/* 3-Step Progress Bar */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-300/90 bg-[#e6ebf1] p-1.5">
        {(
          [
            [1, "1. Category & Dates"],
            [2, "2. Driver Details"],
            [3, "3. Payment & Create"],
          ] as const
        ).map(([num, label]) => {
          const active = step === num;
          const reachable = num === 1 || (num === 2 && !step1Error) || (num === 3 && !step1Error && !step2Error);
          return (
            <button
              key={num}
              type="button"
              disabled={!reachable}
              onClick={() => {
                setError(null);
                setStep(num);
              }}
              className={`h-10 rounded-xl px-3 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                active
                  ? "bg-[#0B3048] text-white shadow-sm"
                  : "text-[#0B3048] hover:bg-white/70"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* STEP 1: Category, Locations, Dates & Cover */}
      {step === 1 && (
        <div className="space-y-4">
          <p className="eyebrow text-[#0B3048]">STEP 1 · CATEGORY, LOCATIONS &amp; SCHEDULE</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Vehicle Category<span className="ml-0.5 text-red-700">*</span>
              </span>
              <CustomDropdown
                size="sm"
                value={categoryId}
                onChange={(val) => {
                  setCategoryId(val);
                  setError(null);
                }}
                options={categoryOptions}
                ariaLabel="Vehicle Category"
                placeholder="Select a category"
              />
            </div>

            {selectedCategory && (
              <div className={`sm:col-span-2 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs ${neumorphicInset}`}>
                <div>
                  <span className="font-semibold text-[#0B3048]">{selectedCategory.name}</span>
                  <span className="ml-2 text-slate-600">
                    {pickupMatchingVehicles.length} at pickup branch · {matchingVehicles.length} total in category
                  </span>
                </div>
                <div className="price-mono text-sm font-semibold text-[#0B3048]">
                  {formatNZD(selectedCategory.defaultDailyRate)}{" "}
                  <span className="text-xs font-normal text-slate-600">/ day</span>
                </div>
              </div>
            )}

            <div className={`sm:col-span-2 px-4 py-2.5 text-xs text-slate-700 ${neumorphicInset}`}>
              <span className="font-semibold text-[#0B3048]">Vehicle allocation:</span>{" "}
              Allocate the vehicle after this booking is made (matches the customer booking flow).
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Pickup location<span className="ml-0.5 text-red-700">*</span>
              </span>
              <CustomDropdown
                size="sm"
                value={pickupLocationId}
                onChange={(val) => {
                  setPickupLocationId(val);
                  setError(null);
                }}
                options={locationOptions}
                ariaLabel="Pickup location"
                showLocationPin
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Return location<span className="ml-0.5 text-red-700">*</span>
              </span>
              <CustomDropdown
                size="sm"
                value={returnLocationId}
                onChange={(val) => {
                  setReturnLocationId(val);
                  setError(null);
                }}
                options={locationOptions}
                ariaLabel="Return location"
                showLocationPin
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Pickup date<span className="ml-0.5 text-red-700">*</span>
              </span>
              <div className="min-w-0 overflow-visible"><TripleDatePicker
                ariaLabel="Pickup date"
                value={pickupDate}
                onChange={(val) => {
                  setPickupDate(val);
                  setError(null);
                }}
                min={todayNz}
                align="left"
              /></div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Pickup time<span className="ml-0.5 text-red-700">*</span>
              </span>
              <div className="[&_button]:!h-10 [&_button]:!min-h-10 [&_button]:!py-0 [&_button]:!leading-none"><TimePicker value={pickupTime} onChange={setPickupTime} ariaLabel="Pickup time" /></div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Return date<span className="ml-0.5 text-red-700">*</span>
              </span>
              <div className="min-w-0 overflow-visible"><TripleDatePicker
                ariaLabel="Return date"
                value={returnDate}
                onChange={(val) => {
                  setReturnDate(val);
                  setError(null);
                }}
                min={pickupDate || todayNz}
                align="left"
              /></div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Return time<span className="ml-0.5 text-red-700">*</span>
              </span>
              <div className="[&_button]:!h-10 [&_button]:!min-h-10 [&_button]:!py-0 [&_button]:!leading-none"><TimePicker value={returnTime} onChange={setReturnTime} ariaLabel="Return time" /></div>
            </div>

            {insuranceTiers.length > 0 && (
              <div className="sm:col-span-2 grid gap-3 pt-1 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-700">Cover tier</span>
                  <CustomDropdown
                    size="sm"
                    value={insuranceTierId}
                    onChange={setInsuranceTierId}
                    options={insuranceOptions}
                    ariaLabel="Cover tier"
                    placeholder="Select cover tier"
                  />
                </div>
                {selectedTier && (
                  <div className={`h-10 flex items-center px-3.5 text-xs text-slate-700 ${neumorphicInset}`}>
                    Excess: <span className="ml-1 font-semibold text-[#0B3048]">{formatNZD(selectedTier.excess)}</span> · Bond:{" "}
                    <span className="ml-1 font-semibold text-[#0B3048]">{formatNZD(selectedTier.bond)}</span>
                  </div>
                )}
              </div>
            )}
            {extras.length > 0 && (
              <div className="sm:col-span-2 space-y-2 pt-2">
                <span className="block text-xs font-medium text-slate-700">Add-ons &amp; Extras</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {extras
                    .filter((ex) => {
                      const n = (ex.name || "").toLowerCase();
                      if (
                        n.includes("after-hours") ||
                        n.includes("after hours") ||
                        n.includes("relocation") ||
                        n.includes("late drop") ||
                        n.includes("under or over") ||
                        n.includes("additional driver")
                      ) {
                        return false;
                      }
                      return (ex.pricePerDay ?? 0) > 0;
                    })
                    .map((ex) => {
                      const qty = extraQuantities[ex.id] ?? 0;
                      const checked = qty > 0;
                      return (
                        <div
                          key={ex.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition-all ${
                            checked
                              ? "border-[#0B3048] bg-white shadow-[4px_4px_12px_rgba(15,23,42,0.08)]"
                              : "border-slate-300/90 bg-white/80 hover:border-slate-400"
                          }`}
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const isChecked = e.target.checked;
                                setExtraQuantities((prev) => ({
                                  ...prev,
                                  [ex.id]: isChecked ? Math.max(1, prev[ex.id] ?? 1) : 0,
                                }));
                              }}
                              className="h-4 w-4 shrink-0 rounded border-slate-400 accent-[#0B3048]"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#0B3048]">{ex.name}</p>
                              <p className="text-[11px] text-slate-600">{formatNZD(ex.pricePerDay ?? 0)} / day</p>
                            </div>
                          </label>
                          {checked && (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setExtraQuantities((prev) => ({
                                    ...prev,
                                    [ex.id]: Math.max(0, (prev[ex.id] ?? 0) - 1),
                                  }))
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white font-bold text-[#0B3048] hover:bg-slate-100"
                                aria-label={`Decrease ${ex.name}`}
                              >
                                −
                              </button>
                              <span className="w-5 text-center font-semibold text-[#0B3048] tabular-nums">{qty}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setExtraQuantities((prev) => ({
                                    ...prev,
                                    [ex.id]: (prev[ex.id] ?? 0) + 1,
                                  }))
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white font-bold text-[#0B3048] hover:bg-slate-100"
                                aria-label={`Increase ${ex.name}`}
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: Primary & Additional Drivers */}
      {step === 2 && (
        <div className="space-y-4">
          <p className="eyebrow text-[#0B3048]">STEP 2 · PRIMARY &amp; ADDITIONAL DRIVERS</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <F label="First name *" value={driverFirstName} onChange={setDriverFirstName} required />
            <F label="Last name *" value={driverLastName} onChange={setDriverLastName} required />
            <F label="Phone *" value={driverPhone} onChange={setDriverPhone} required />
            <F label="Email *" type="email" value={driverEmail} onChange={setDriverEmail} required />
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Date of birth<span className="ml-0.5 text-red-700">*</span>
              </span>
              <div className="min-w-0 overflow-visible"><TripleDatePicker
                ariaLabel="Date of birth"
                value={driverDob}
                onChange={(val) => {
                  setDriverDob(val);
                  setError(null);
                }}
                max={maxDobNz}
                minYear={1925}
                align="left"
              /></div>
            </div>
            <F label="Licence number *" value={licenceNumber} onChange={setLicenceNumber} required />
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Licence expiry date<span className="ml-0.5 text-red-700">*</span>
              </span>
              <div className="min-w-0 overflow-visible"><TripleDatePicker
                ariaLabel="Licence expiry date"
                value={licenceExpiry}
                onChange={(val) => {
                  setLicenceExpiry(val);
                  setError(null);
                }}
                min={todayNz}
                align="right"
              /></div>
            </div>
            <F label="Licence issuing country" value={licenceCountry} onChange={setLicenceCountry} />
            <F label="Licence class" value={licenceClass} onChange={setLicenceClass} />
            <F label="Address line 1" value={driverAddress1} onChange={setDriverAddress1} />
            <F label="Address line 2" value={driverAddress2} onChange={setDriverAddress2} />
            <F label="City" value={driverCity} onChange={setDriverCity} />
            <F label="Postcode" value={driverPostcode} onChange={setDriverPostcode} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-white px-4 py-3.5 shadow-[6px_6px_16px_rgba(15,23,42,0.08),-4px_-4px_12px_rgba(255,255,255,0.95)]">
            <div>
              <p className="text-xs font-bold text-[#0B3048]">Additional drivers</p>
              <p className="text-[11px] text-slate-600">
                {formatNZD(additionalDriverDailyRateCents)}/day per additional driver (from Extras).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={removeExtraDriver}
                disabled={extraDrivers.length === 0}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-400 bg-white text-sm font-bold text-[#0B3048] hover:bg-slate-100 disabled:opacity-40"
                aria-label="Remove additional driver"
              >
                −
              </button>
              <span className="w-6 text-center text-sm font-semibold text-[#0B3048] tabular-nums">
                {extraDrivers.length}
              </span>
              <button
                type="button"
                onClick={addExtraDriver}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-400 bg-white text-sm font-bold text-[#0B3048] hover:bg-slate-100"
                aria-label="Add another driver"
              >
                +
              </button>
            </div>
          </div>

          {extraDrivers.map((drv, idx) => (
            <div key={drv.id} className={`grid gap-3 p-4 sm:grid-cols-2 ${neumorphicInset}`}>
              <p className="sm:col-span-2 text-xs font-semibold text-[#0B3048]">Additional driver {idx + 1}</p>
              <F
                label="First name *"
                value={drv.firstName}
                onChange={(v) =>
                  setExtraDrivers((prev) => prev.map((r, i) => (i === idx ? { ...r, firstName: v } : r)))
                }
                required
              />
              <F
                label="Last name *"
                value={drv.lastName}
                onChange={(v) =>
                  setExtraDrivers((prev) => prev.map((r, i) => (i === idx ? { ...r, lastName: v } : r)))
                }
                required
              />
              <F
                label="Phone *"
                value={drv.phone}
                onChange={(v) =>
                  setExtraDrivers((prev) => prev.map((r, i) => (i === idx ? { ...r, phone: v } : r)))
                }
                required
              />
              <F
                label="Email"
                type="email"
                value={drv.email}
                onChange={(v) =>
                  setExtraDrivers((prev) => prev.map((r, i) => (i === idx ? { ...r, email: v } : r)))
                }
              />
              <F
                label="Licence number *"
                value={drv.licenceNumber}
                onChange={(v) =>
                  setExtraDrivers((prev) => prev.map((r, i) => (i === idx ? { ...r, licenceNumber: v } : r)))
                }
                required
              />
              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  Licence expiry date<span className="ml-0.5 text-red-700">*</span>
                </span>
                <div className="min-w-0 overflow-visible"><TripleDatePicker
                  ariaLabel={`Additional driver ${idx + 1} licence expiry date`}
                  value={drv.licenceExpiry}
                  onChange={(v) => {
                    setExtraDrivers((prev) => prev.map((r, i) => (i === idx ? { ...r, licenceExpiry: v } : r)));
                    setError(null);
                  }}
                  min={todayNz}
                  align="right"
                /></div>
              </div>
              <F
                label="Licence country"
                value={drv.licenceCountry}
                onChange={(v) =>
                  setExtraDrivers((prev) => prev.map((r, i) => (i === idx ? { ...r, licenceCountry: v } : r)))
                }
              />
              <F
                label="City"
                value={drv.city}
                onChange={(v) =>
                  setExtraDrivers((prev) => prev.map((r, i) => (i === idx ? { ...r, city: v } : r)))
                }
              />
            </div>
          ))}
        </div>
      )}

      {/* STEP 3: Payment & Create Booking */}
      {step === 3 && (
        <div className="space-y-4">
          <p className="eyebrow text-[#0B3048]">STEP 3 · RATE SUMMARY, PAYMENT &amp; CONFIRMATION</p>

          <div className={`space-y-2 p-4 ${neumorphicInset}`}>
            <div className="flex items-center justify-between">
              <p className="eyebrow text-[#0B3048]">AUTO-CALCULATED RATE SUMMARY</p>
              {pricingLoading && (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B3048]">
                  <span className="h-2 w-20 overflow-hidden rounded-full bg-slate-200">
                    <span className="block h-full w-1/2 animate-pulse rounded-full bg-[#0B3048]" />
                  </span>
                  <span>Calculating…</span>
                </span>
              )}
              {!pricingLoading && pricingError && (
                <span className="text-xs font-bold text-red-700">{pricingError}</span>
              )}
            </div>

            {pricing ? (
              <div className="space-y-1.5 text-xs text-slate-700">
                {Array.isArray(pricing.breakdown) && pricing.breakdown.length > 0 ? (
                  pricing.breakdown.map((item, i) => (
                    <div key={`${item.label}-${i}`} className="flex justify-between gap-2">
                      <span>{item.label}</span>
                      <span className="font-semibold text-[#0B3048] tabular-nums">{formatNZD(item.amount)}</span>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span>Rental ({pricing.days}d)</span>
                      <span className="font-semibold text-[#0B3048] tabular-nums">{formatNZD(pricing.baseAmount)}</span>
                    </div>
                    {pricing.extrasAmount > 0 && (
                      <div className="flex justify-between">
                        <span>Extras &amp; additional drivers ({extraDrivers.length})</span>
                        <span className="font-semibold text-[#0B3048] tabular-nums">{formatNZD(pricing.extrasAmount)}</span>
                      </div>
                    )}
                  </>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-[#0B3048]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatNZD(pricing.total)}</span>
                </div>
                {capturePayment && Number.isFinite(Number(paymentAmountDollars)) && Number(paymentAmountDollars) > 0 && (
                  <>
                    <div className="flex justify-between text-emerald-800">
                      <span>Capturing now ({paymentMethod.toUpperCase()})</span>
                      <span className="font-semibold tabular-nums">
                        -{formatNZD(Math.round(Number(paymentAmountDollars) * 100))}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-[#0B3048]">
                      <span>Balance due after capture</span>
                      <span className="tabular-nums">
                        {formatNZD(Math.max(0, pricing.total - Math.round(Number(paymentAmountDollars) * 100)))}
                      </span>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-600">Select dates and category in Step 1 to calculate total.</p>
            )}
          </div>

          <div className={`space-y-3 p-4 ${neumorphicInset}`}>
            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0B3048]">
                <input
                  type="checkbox"
                  checked={capturePayment}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setCapturePayment(checked);
                    if (checked) setPaymentMode("offline_pos");
                    else setPaymentMode("later");
                    if (checked && pricing && paymentAmountDollars === "") {
                      setPaymentAmountDollars((pricing.total / 100).toFixed(2));
                    }
                  }}
                />
                <span>Capture payment now</span>
              </label>

              <span className="group relative inline-flex items-center">
                <button
                  type="button"
                  aria-label="About Capture payment now"
                  className="inline-flex !h-4 !w-4 !min-h-0 !min-w-0 !p-0 shrink-0 aspect-square items-center justify-center rounded-full border border-slate-500 bg-white text-[10px] font-bold leading-none text-[#0B3048] hover:border-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]/25"
                >
                  ?
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none invisible absolute right-0 bottom-full z-30 mb-2 w-72 rounded-xl border border-slate-700 bg-[#0B3048] p-3 text-[11px] font-normal leading-relaxed text-white opacity-0 shadow-xl transition-all group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
                >
                  Records a payment already collected offline (in-branch EFTPOS, cash, bank transfer, or external card terminal). It does not process a live Stripe card charge. Leave unchecked to create an unpaid booking and collect later.
                </span>
              </span>
            </div>

            {capturePayment && (
              <div className="grid gap-3 pt-1 sm:grid-cols-3">
                <F label="Amount (NZD)" value={paymentAmountDollars} onChange={(v) => { setPaymentAmountTouched(true); setPaymentAmountDollars(v); }} />
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-700">Method</span>
                  <CustomDropdown
                    size="sm"
                    value={paymentMethod}
                    onChange={(v) => setPaymentMethod(v as "card" | "cash" | "bank_transfer" | "eftpos")}
                    options={[
                      { value: "eftpos", label: "EFTPOS" },
                      { value: "card", label: "Card terminal" },
                      { value: "cash", label: "Cash" },
                      { value: "bank_transfer", label: "Bank transfer" },
                    ]}
                    ariaLabel="Payment method"
                  />
                </div>
                <F label="Reference / receipt" value={paymentReference} onChange={setPaymentReference} />
              </div>
            )}

            <F label="Internal notes" value={notes} onChange={setNotes} />
          </div>
        </div>
      )}

      {/* Navigation & Error Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-300/90 pt-4">
        <div className="flex items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((s) => (s - 1) as 1 | 2 | 3);
              }}
              className="h-10 rounded-xl border border-slate-400 bg-white px-4 text-xs font-semibold text-[#0B3048] hover:bg-slate-100"
            >
              ← Back
            </button>
          )}
          {step < 3 ? (
            <button
              key="next-step"
              type="button"
              disabled={step === 1 ? Boolean(step1Error) : Boolean(step2Error)}
              onClick={() => {
                setError(null);
                setStep((s) => (s + 1) as 1 | 2 | 3);
              }}
              className="h-10 rounded-xl bg-[#0B3048] px-5 text-xs font-semibold text-white hover:bg-[#0B3048]/90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {step === 1 ? "Next: Driver Details →" : "Next: Payment & Review →"}
            </button>
          ) : (
            <button
              key="submit-booking"
              type="submit"
              disabled={pending || pricingLoading || Boolean(step1Error) || Boolean(step2Error) || Boolean(step3Error)}
              className="h-10 rounded-xl bg-[#0B3048] px-5 text-xs font-semibold text-white hover:bg-[#0B3048]/90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {pending
                ? "Creating booking…"
                : pricingLoading
                  ? "Calculating rate…"
                  : `Create Booking with ${formatNZD((() => {
                      if (!capturePayment) return 0;
                      const amt = Number(paymentAmountDollars);
                      if (!paymentAmountDollars.trim() || !Number.isFinite(amt) || amt <= 0) return 0;
                      return Math.round(amt * 100);
                    })())}`}
            </button>
          )}
        </div>

        <p className={error || activeValidationError ? "text-xs font-bold text-red-700" : "text-xs text-slate-600"}>
          {error ||
            activeValidationError ||
            "Completes category-based booking, saves all driver records, and prompts vehicle allocation."}
        </p>
      </div>
    </form>
  );
}
