"use client";

import { parseStringArray } from "@/lib/json-array";
import { useState , useRef} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { Vehicle, VehicleCategory, Location, InsuranceTier, Extra } from "@prisma/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea, Checkbox } from "@/components/ui/form";
import { ImageUploader } from "@/components/admin/image-uploader";
import { FieldHint } from "@/components/ui/field-hint";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { TripleDatePicker } from "@/components/admin/triple-date-picker";
import { createVehicle, updateVehicle } from "@/app/(admin)/admin/(shell)/vehicles/actions";
import { normalizeFuelLevel, type FuelLevel } from "@/lib/booking-inspection";

type Props = {
  categories: VehicleCategory[];
  locations: Location[];
  tiers: InsuranceTier[];
  extras: Extra[];
  vehicle?: Vehicle;
  mode: "create" | "edit";
};

const TRANSMISSION_OPTIONS: readonly DropdownOption[] = [
  { value: "Automatic", label: "Automatic" },
  { value: "Manual", label: "Manual" },
];

const FUEL_TYPE_OPTIONS: readonly DropdownOption[] = [
  { value: "Petrol", label: "Petrol" },
  { value: "Diesel", label: "Diesel" },
  { value: "Hybrid", label: "Hybrid" },
  { value: "EV", label: "EV" },
];

const STATUS_OPTIONS: readonly DropdownOption[] = [
  { value: "Available", label: "Available" },
  { value: "On hire", label: "On hire" },
  { value: "Maintenance", label: "Maintenance" },
  { value: "Retired", label: "Retired" },
];

const FUEL_LEVEL_OPTIONS: readonly DropdownOption[] = [
  { value: "Empty", label: "Empty (0%)" },
  { value: "1/8", label: "1/8 (13%)" },
  { value: "2/8", label: "2/8 (25%)" },
  { value: "3/8", label: "3/8 (38%)" },
  { value: "4/8", label: "4/8 (50%)" },
  { value: "5/8", label: "5/8 (63%)" },
  { value: "6/8", label: "6/8 (75%)" },
  { value: "7/8", label: "7/8 (88%)" },
  { value: "Full", label: "Full (100%)" },
];

function Section({
  title,
  active = false,
  onFocusSection,
  onBlurSection,
  children,
}: {
  title: string;
  active?: boolean;
  onFocusSection?: () => void;
  onBlurSection?: (e: React.FocusEvent<HTMLElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <section
      onFocusCapture={onFocusSection}
      onBlurCapture={onBlurSection}
      className={`rounded-2xl border bg-white p-4 transition-all duration-200 sm:p-5 ${
        active
          ? "-translate-y-0.5 border-[#0E5468] ring-2 ring-[#0E5468]/35 shadow-[0_20px_40px_-16px_rgba(14,84,104,0.35)]"
          : "border-slate-200 shadow-[0_10px_26px_-18px_rgba(11,48,72,0.24)]"
      }`}
    >
      <p className={`eyebrow mb-3 text-[11px] font-extrabold uppercase tracking-[0.14em] transition-colors ${active ? "text-[#0E5468]" : "text-[#0B3048]"}`}>
        {title}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">{children}</div>
    </section>
  );
}

export function VehicleForm({ categories, locations, tiers, extras, vehicle, mode }: Props) {
  const todayNz = new Date().toLocaleDateString("en-CA", { timeZone: "Pacific/Auckland" });
  const router = useRouter();
  const [photos, setPhotos] = useState<string[]>(parseStringArray(vehicle?.photos));
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement | null>(null);
  const bypassDiffOnceRef = useRef(false);
  const [pendingSubmitData, setPendingSubmitData] = useState<Record<string, unknown> | null>(null);
  const [pendingDiffs, setPendingDiffs] = useState<{ field: string; before: string; after: string }[]>([]);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [rego, setRego] = useState(vehicle?.rego ?? "");

  const [categoryId, setCategoryId] = useState(
    vehicle?.categoryId ?? categories[0]?.id ?? "",
  );
  const [locationId, setLocationId] = useState(
    vehicle?.locationId ?? locations[0]?.id ?? "",
  );
  const [transmission, setTransmission] = useState(
    vehicle?.transmission ?? "Automatic",
  );
  const [fuelType, setFuelType] = useState(vehicle?.fuelType ?? "Petrol");
  const [status, setStatus] = useState(vehicle?.status ?? "Available");
  const [fuelLevel, setFuelLevel] = useState(normalizeFuelLevel(vehicle?.fuelLevel) ?? "Full");

  const [wofExpiry, setWofExpiry] = useState(
    vehicle?.wofExpiry ? vehicle.wofExpiry.toISOString().slice(0, 10) : "",
  );
  const [regoExpiry, setRegoExpiry] = useState(
    vehicle?.regoExpiry ? vehicle.regoExpiry.toISOString().slice(0, 10) : "",
  );
  const [serviceDueDate, setServiceDueDate] = useState(
    vehicle?.serviceDueDate ? vehicle.serviceDueDate.toISOString().slice(0, 10) : "",
  );
  const [inspectionExpiry, setInspectionExpiry] = useState(
    vehicle?.inspectionExpiry ? vehicle.inspectionExpiry.toISOString().slice(0, 10) : "",
  );
  const [purchaseDate, setPurchaseDate] = useState(
    vehicle?.purchaseDate ? vehicle.purchaseDate.toISOString().slice(0, 10) : "",
  );

  const categoryOptions: DropdownOption[] =
    categories.length > 0
      ? categories.map((c) => ({ value: c.id, label: c.name }))
      : [{ value: "", label: "No active categories available — create one in Categories first" }];
  const locationOptions: DropdownOption[] =
    locations.length > 0
      ? locations.map((l) => ({ value: l.id, label: l.name }))
      : [{ value: "", label: "No active locations available — add a location in D1/Settings first" }];

  function renderFieldError(key: string) {
    const msg = fieldErrors[key];
    if (!msg) return null;
    return <p className="mt-1 text-xs font-medium text-rose-700">{msg}</p>;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      const fd = new FormData(e.currentTarget);
      const nextFieldErrors: Record<string, string> = {};
      const regoVal = String(fd.get("rego") ?? "").trim();
      const yearVal = String(fd.get("year") ?? "").trim();
      const makeVal = String(fd.get("make") ?? "").trim();
      const modelVal = String(fd.get("model") ?? "").trim();
      const typeVal = String(fd.get("type") ?? "").trim();
      const seatsVal = String(fd.get("seats") ?? "").trim();
      const doorsVal = String(fd.get("doors") ?? "").trim();
      const depositVal = String(fd.get("deposit") ?? "").trim();
      const odometerVal = String(fd.get("odometer") ?? "").trim();
      const serviceDueOdoVal = String(fd.get("serviceDueOdometer") ?? "").trim();
      const tierIds = fd.getAll("insuranceTierIds").map(String).filter(Boolean);

      if (!regoVal) nextFieldErrors.rego = "Rego is required.";
      if (!yearVal || Number.isNaN(Number(yearVal))) nextFieldErrors.year = "Year is required.";
      if (!makeVal) nextFieldErrors.make = "Make is required.";
      if (!modelVal) nextFieldErrors.model = "Model is required.";
      if (!categoryId) {
        nextFieldErrors.categoryId =
          categories.length === 0
            ? "Category is required. No active categories exist yet — add one under Categories."
            : "Category is required.";
      }
      if (!typeVal) nextFieldErrors.type = "Type is required.";
      if (!seatsVal || Number(seatsVal) < 2) nextFieldErrors.seats = "Seats (2-12) is required.";
      if (!doorsVal || Number(doorsVal) < 2) nextFieldErrors.doors = "Doors (2-6) is required.";
      if (!depositVal || Number.isNaN(Number(depositVal))) nextFieldErrors.deposit = "Deposit is required.";
      if (!locationId) {
        nextFieldErrors.locationId =
          locations.length === 0
            ? "Location is required. No active locations exist yet — add a branch location first."
            : "Location is required.";
      }
      if (!odometerVal || Number.isNaN(Number(odometerVal))) nextFieldErrors.odometer = "Odometer (km) is required.";
      if (!wofExpiry) nextFieldErrors.wofExpiry = "WOF expiry is required.";
      if (!regoExpiry) nextFieldErrors.regoExpiry = "Registration expiry is required.";
      if (!serviceDueDate) nextFieldErrors.serviceDueDate = "Service due date is required.";
      if (wofExpiry && wofExpiry < todayNz) nextFieldErrors.wofExpiry = "WOF expiry cannot be in the past.";
      if (regoExpiry && regoExpiry < todayNz) nextFieldErrors.regoExpiry = "Registration expiry cannot be in the past.";
      if (serviceDueDate && serviceDueDate < todayNz) nextFieldErrors.serviceDueDate = "Service due date cannot be in the past.";
      if (inspectionExpiry && inspectionExpiry < todayNz) nextFieldErrors.inspectionExpiry = "Inspection expiry cannot be in the past.";
      if (purchaseDate && purchaseDate > todayNz) nextFieldErrors.purchaseDate = "Purchase date cannot be in the future.";
      if (!serviceDueOdoVal || Number.isNaN(Number(serviceDueOdoVal))) {
        nextFieldErrors.serviceDueOdometer = "Service due odometer is required.";
      }
      if (tierIds.length === 0) {
        nextFieldErrors.insuranceTierIds =
          tiers.length === 0
            ? "Select at least one insurance tier. No active insurance tiers exist yet — add one under Settings."
            : "Select at least one insurance tier.";
      }
      const payload = {
        rego: fd.get("rego"),
        vin: fd.get("vin") ?? "",
        chassisNumber: fd.get("chassisNumber") ?? "",
        make: fd.get("make"),
        model: fd.get("model"),
        year: fd.get("year"),
        categoryId,
        type: fd.get("type"),
        colour: fd.get("colour") ?? "",
        seats: fd.get("seats"),
        doors: fd.get("doors"),
        transmission,
        fuelType,
        locationId,
        status,
        deposit: fd.get("deposit"),
        oneWayEligible: true,
        insuranceTierIds: fd.getAll("insuranceTierIds").map(String),
        extraIds: fd.getAll("extraIds").map(String),
        photos,
        description: fd.get("description") ?? "",
        features: String(fd.get("features") ?? "")
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        odometer: fd.get("odometer"),
        fuelLevel,
        wofExpiry,
        regoExpiry,
        serviceDueDate,
        serviceDueOdometer: fd.get("serviceDueOdometer") || undefined,
        inspectionExpiry: inspectionExpiry || "",
        purchaseDate: purchaseDate || "",
        purchasePrice: fd.get("purchasePrice") || undefined,
        currentValue: fd.get("currentValue") || undefined,
        initialExpenseAmount: fd.get("initialExpenseAmount") || undefined,
        initialExpenseNotes: fd.get("initialExpenseNotes") ?? "",
        internalNotes: fd.get("internalNotes") ?? "",
      };

      if (Object.keys(nextFieldErrors).length > 0) {
        setFieldErrors(nextFieldErrors);
        const uniqueMsgs = Array.from(new Set(Object.values(nextFieldErrors)));
        setError(`Please fix the following required fields: ${uniqueMsgs.join(" ")}`);
        return;
      }

      const res =
        mode === "create"
          ? await createVehicle(payload)
          : await updateVehicle(vehicle!.id, payload);

      if (!res.ok) {
        setError(res.error);
        const mapped: Record<string, string> = { ...nextFieldErrors };
        const parts = res.error.split(". ").map((s) => s.trim()).filter(Boolean);
        for (const msg of parts) {
          const lower = msg.toLowerCase();
          if (lower.includes("rego") && !lower.includes("registration expiry")) mapped.rego = mapped.rego || msg;
          if (lower.includes("make")) mapped.make = mapped.make || msg;
          if (lower.includes("model")) mapped.model = mapped.model || msg;
          if (lower.includes("year")) mapped.year = mapped.year || msg;
          if (lower.includes("category")) mapped.categoryId = mapped.categoryId || msg;
          if (lower.includes("type") && !lower.includes("fuel")) mapped.type = mapped.type || msg;
          if (lower.includes("seats")) mapped.seats = mapped.seats || msg;
          if (lower.includes("doors")) mapped.doors = mapped.doors || msg;
          if (lower.includes("deposit")) mapped.deposit = mapped.deposit || msg;
          if (lower.includes("location")) mapped.locationId = mapped.locationId || msg;
          if (lower.includes("odometer") && !lower.includes("service due")) mapped.odometer = mapped.odometer || msg;
          if (lower.includes("wof")) mapped.wofExpiry = mapped.wofExpiry || msg;
          if (lower.includes("registration expiry")) mapped.regoExpiry = mapped.regoExpiry || msg;
          if (lower.includes("service due date")) mapped.serviceDueDate = mapped.serviceDueDate || msg;
          if (lower.includes("service due odometer")) mapped.serviceDueOdometer = mapped.serviceDueOdometer || msg;
          if (lower.includes("insurance tier")) mapped.insuranceTierIds = mapped.insuranceTierIds || msg;
          if (lower.includes("invalid url") || lower.includes("photo")) mapped.photos = mapped.photos || msg;
        }
        setFieldErrors(mapped);
        return;
      }
      router.push(`/admin/vehicles/${res.id}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-4">
      <Section
        title="IDENTITY"
        active={activeSection === "IDENTITY"}
        onFocusSection={() => setActiveSection("IDENTITY")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "IDENTITY" ? null : prev));
          }
        }}
      >
        <div>
          <Label required>
            Rego{" "}
            <FieldHint text="The vehicle plate, e.g. MBK421. Uppercase letters and numbers only. Must be unique among active vehicles." />
          </Label>
          <Input
            name="rego"
            maxLength={10}
            value={rego}
            onChange={(e) => setRego(e.target.value.toUpperCase())}
            className="mt-1 rounded-xl uppercase"
          />
          {renderFieldError("rego")}
        </div>
        <div>
          <Label required>Year</Label>
          <Input
            name="year"
            type="number"
            defaultValue={vehicle?.year ?? new Date().getFullYear()}
            className="mt-1 rounded-xl"
          />
          {renderFieldError("year")}
        </div>
        <div>
          <Label required>Make</Label>
          <Input
            name="make"
            defaultValue={vehicle?.make}
            className="mt-1 rounded-xl"
          />
          {renderFieldError("make")}
        </div>
        <div>
          <Label required>Model</Label>
          <Input
            name="model"
            defaultValue={vehicle?.model}
            className="mt-1 rounded-xl"
          />
          {renderFieldError("model")}
        </div>
        <div>
          <Label required>Category</Label>
          <div className="mt-1 min-w-0 [&>div>button]:!h-9 [&>div>button]:!min-h-9 [&>div>button]:!py-0 [&>div>button]:!leading-none">
              <CustomDropdown
              ariaLabel="Vehicle category"
              value={categoryId}
              options={categoryOptions}
              onChange={setCategoryId}
            
                size="sm"
              />
            </div>
          {categories.length === 0 && (
            <p className="mt-1 text-xs text-amber-800">No active categories found. Create one under Categories first.</p>
          )}
          {renderFieldError("categoryId")}
        </div>
        <div>
          <Label required>Type</Label>
          <Input
            name="type"
            defaultValue={vehicle?.type}
            placeholder="Sedan, SUV, Ute..."
            className="mt-1 rounded-xl"
          />
          {renderFieldError("type")}
        </div>
        <div>
          <Label>Colour</Label>
          <Input
            name="colour"
            defaultValue={vehicle?.colour ?? ""}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>VIN</Label>
          <Input
            name="vin"
            maxLength={32}
            defaultValue={vehicle?.vin ?? ""}
            placeholder="Vehicle Identification Number"
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>Chassis number</Label>
          <Input
            name="chassisNumber"
            maxLength={40}
            defaultValue={vehicle?.chassisNumber ?? ""}
            placeholder="Chassis / frame number"
            className="mt-1 rounded-xl"
          />
        </div>
      </Section>

      <Section
        title="SPECIFICATIONS"
        active={activeSection === "SPECIFICATIONS"}
        onFocusSection={() => setActiveSection("SPECIFICATIONS")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "SPECIFICATIONS" ? null : prev));
          }
        }}
      >
        <div>
          <Label required>Seats (2-12)</Label>
          <Input
            name="seats"
            type="number"
            min={2}
            max={12}
            defaultValue={vehicle?.seats}
            className="mt-1 rounded-xl"
          />
          {renderFieldError("seats")}
        </div>
        <div>
          <Label required>Doors (2-6)</Label>
          <Input
            name="doors"
            type="number"
            min={2}
            max={6}
            defaultValue={vehicle?.doors}
            className="mt-1 rounded-xl"
          />
          {renderFieldError("doors")}
        </div>
        <div>
          <Label required>Transmission</Label>
          <div className="mt-1 min-w-0 [&>div>button]:!h-9 [&>div>button]:!min-h-9 [&>div>button]:!py-0 [&>div>button]:!leading-none">
              <CustomDropdown
              ariaLabel="Transmission"
              value={transmission}
              options={TRANSMISSION_OPTIONS}
              onChange={setTransmission}
            
                size="sm"
              />
            </div>
        </div>
        <div>
          <Label required>Fuel type</Label>
          <div className="mt-1 min-w-0 [&>div>button]:!h-9 [&>div>button]:!min-h-9 [&>div>button]:!py-0 [&>div>button]:!leading-none">
              <CustomDropdown
              ariaLabel="Fuel type"
              value={fuelType}
              options={FUEL_TYPE_OPTIONS}
              onChange={setFuelType}
            
                size="sm"
              />
            </div>
        </div>
        <div className="sm:col-span-2">
          <Label>Features (one per line)</Label>
          <Textarea
            name="features"
            rows={4}
            defaultValue={parseStringArray(vehicle?.features).join("\n")}
            placeholder={"Bluetooth\nReversing camera"}
            className="mt-1 rounded-xl"
          />
        </div>
      </Section>

      <Section
        title="SECURITY BOND (NZD)"
        active={activeSection === "SECURITY BOND (NZD)"}
        onFocusSection={() => setActiveSection("SECURITY BOND (NZD)")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "SECURITY BOND (NZD)" ? null : prev));
          }
        }}
      >
        <div>
          <Label required>
            Deposit{" "}
            <FieldHint text="Bond held at pickup. Refunded on safe return. Amount depends on the insurance tier chosen by the customer." />
          </Label>
          <Input
            name="deposit"
            type="number"
            min={0}
            defaultValue={vehicle ? vehicle.deposit / 100 : 0}
            className="mt-1 rounded-xl"
          />
          {renderFieldError("deposit")}
        </div>
      </Section>

      <Section
        title="LOCATION & STATUS"
        active={activeSection === "LOCATION & STATUS"}
        onFocusSection={() => setActiveSection("LOCATION & STATUS")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "LOCATION & STATUS" ? null : prev));
          }
        }}
      >
        <div>
          <Label required>Location</Label>
          <div className="mt-1 min-w-0 [&>div>button]:!h-9 [&>div>button]:!min-h-9 [&>div>button]:!py-0 [&>div>button]:!leading-none">
              <CustomDropdown
              ariaLabel="Location"
              value={locationId}
              options={locationOptions}
              onChange={setLocationId}
            
                size="sm"
              />
            </div>
          {locations.length === 0 && (
            <p className="mt-1 text-xs text-amber-800">No active locations found. Add a branch location (e.g. Auckland, Hamilton) in D1 or Settings first.</p>
          )}
          {renderFieldError("locationId")}
        </div>
        <div>
          <Label required>Status</Label>
          <div className="mt-1 min-w-0 [&>div>button]:!h-9 [&>div>button]:!min-h-9 [&>div>button]:!py-0 [&>div>button]:!leading-none">
              <CustomDropdown
              ariaLabel="Status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={setStatus}
            
                size="sm"
              />
            </div>
        </div>
        <label className="flex items-center gap-2.5 rounded-2xl border border-fog bg-bone/50 p-3 opacity-85 sm:col-span-2">
          <input type="hidden" name="oneWayEligible" value="on" />
          <Checkbox name="oneWayEligibleDisplay" checked={true} disabled />
          <span className="text-xs font-medium text-ink">
            One-way eligible (Auckland / Hamilton){" "}
            <FieldHint text="Enabled automatically for all vehicles so customers can pick up and drop off at either location." />
          </span>
        </label>
      </Section>

      <Section
        title="COMPLIANCE"
        active={activeSection === "COMPLIANCE"}
        onFocusSection={() => setActiveSection("COMPLIANCE")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "COMPLIANCE" ? null : prev));
          }
        }}
      >
        <div>
          <Label required>Odometer (km)</Label>
          <Input
            name="odometer"
            type="number"
            min={0}
            defaultValue={vehicle?.odometer ?? 0}
            className="mt-1 rounded-xl"
          />
          {renderFieldError("odometer")}
        </div>
        <div>
          <Label required>Fuel level</Label>
          <div className="mt-1 min-w-0 [&>div>button]:!h-9 [&>div>button]:!min-h-9 [&>div>button]:!py-0 [&>div>button]:!leading-none">
              <CustomDropdown
              ariaLabel="Fuel level"
              value={fuelLevel}
              options={FUEL_LEVEL_OPTIONS}
              onChange={(val) => setFuelLevel(normalizeFuelLevel(val) ?? ("Full" as FuelLevel))}
            
                size="sm"
              />
            </div>
        </div>
        <div>
          <Label required>
            WOF expiry{" "}
            <FieldHint text="Warrant of Fitness expiry date. Vehicles without a current WOF cannot legally be hired." />
          </Label>
          <div className="mt-1 min-w-0">
              <TripleDatePicker
              ariaLabel="WOF expiry"
              value={wofExpiry}
              onChange={setWofExpiry}
              align="left" min={todayNz} />
            </div>
          {renderFieldError("wofExpiry")}
        </div>
        <div>
          <Label required>
            Registration expiry{" "}
            <FieldHint text="NZ vehicle registration (rego) expiry date." />
          </Label>
          <div className="mt-1 min-w-0">
              <TripleDatePicker
              ariaLabel="Registration expiry"
              value={regoExpiry}
              onChange={setRegoExpiry}
              min={todayNz}
                align="right"
              />
            </div>
        {renderFieldError("regoExpiry")}</div>
        <div>
          <Label required>
            Service due{" "}
            <FieldHint text="Date of next scheduled service." />
          </Label>
          <div className="mt-1 min-w-0">
              <TripleDatePicker
              ariaLabel="Service due date"
              value={serviceDueDate}
              onChange={setServiceDueDate}
              min={todayNz}
                align="left"
              />
            </div>
          {renderFieldError("serviceDueDate")}
        </div>
        <div>
          <Label required>
            Service due odometer{" "}
            <FieldHint text="Odometer reading at which the next service is due." />
          </Label>
          <Input
            name="serviceDueOdometer"
            type="number"
            defaultValue={vehicle?.serviceDueOdometer ?? undefined}
            className="mt-1 rounded-xl"
          />
          {renderFieldError("serviceDueOdometer")}
        </div>
        <div>
          <Label>
            Inspection expiry{" "}
            <FieldHint text="Optional Certificate of Fitness (COF) or independent inspection expiry." />
          </Label>
          <div className="mt-1 min-w-0">
              <TripleDatePicker
                ariaLabel="Inspection expiry"
                value={inspectionExpiry}
                onChange={setInspectionExpiry}
                min={todayNz}
                align="right"
              />
            </div>
          {renderFieldError("inspectionExpiry")}
        </div>
      </Section>

      <Section
        title="INSURANCE & EXTRAS"
        active={activeSection === "INSURANCE & EXTRAS"}
        onFocusSection={() => setActiveSection("INSURANCE & EXTRAS")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "INSURANCE & EXTRAS" ? null : prev));
          }
        }}
      >
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone">
            Insurance tiers eligible (at least 1)
          </legend>
          {tiers.length === 0 && (
            <p className="mb-2 text-xs text-amber-800">No active insurance tiers found. Add insurance tiers under Settings → Insurance first.</p>
          )}
          <div className="grid gap-2 sm:grid-cols-3">
            {tiers.map((t) => (
              <label
                key={t.id}
                className="flex items-center gap-2.5 rounded-xl border border-fog/80 bg-bone/40 px-3 py-2"
              >
                <Checkbox
                  name="insuranceTierIds"
                  value={t.id}
                  defaultChecked={vehicle?.insuranceTiers.includes(t.id) ?? true}
                />
                <span className="text-xs font-medium text-ink">{t.name}</span>
              </label>
            ))}
          </div>
          {renderFieldError("insuranceTierIds")}
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone">
            Extras eligible
          </legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {extras.map((x) => (
              <label
                key={x.id}
                className="flex items-center gap-2.5 rounded-xl border border-fog/80 bg-bone/40 px-3 py-2"
              >
                <Checkbox
                  name="extraIds"
                  value={x.id}
                  defaultChecked={vehicle?.extras.includes(x.id) ?? true}
                />
                <span className="text-xs font-medium text-ink">{x.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section
        title="PURCHASE & VALUATION"
        active={activeSection === "PURCHASE & VALUATION"}
        onFocusSection={() => setActiveSection("PURCHASE & VALUATION")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "PURCHASE & VALUATION" ? null : prev));
          }
        }}
      >
        <div>
          <Label>Purchase date</Label>
          <div className="mt-1 min-w-0">
              <TripleDatePicker
                ariaLabel="Purchase date"
                value={purchaseDate}
                onChange={setPurchaseDate}
                max={todayNz}
                align="left"
              />
            </div>
          {renderFieldError("purchaseDate")}
        </div>
        <div>
          <Label>Purchase price (NZD)</Label>
          <Input
            name="purchasePrice"
            type="number"
            min={0}
            step="0.01"
            defaultValue={vehicle?.purchasePrice ? vehicle.purchasePrice / 100 : undefined}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>Current value (NZD)</Label>
          <Input
            name="currentValue"
            type="number"
            min={0}
            step="0.01"
            defaultValue={vehicle?.currentValue ? vehicle.currentValue / 100 : undefined}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>
            Initial expenses (NZD){" "}
            <FieldHint text="Optional upfront or setup expenses recorded against this vehicle." />
          </Label>
          <Input
            name="initialExpenseAmount"
            type="number"
            min={0}
            step="0.01"
            placeholder="0.00"
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>Expense notes</Label>
          <Input
            name="initialExpenseNotes"
            placeholder="Optional note for expense entry"
            className="mt-1 rounded-xl"
          />
        </div>
      </Section>

      <Section
        title="PHOTOS"
        active={activeSection === "PHOTOS"}
        onFocusSection={() => setActiveSection("PHOTOS")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "PHOTOS" ? null : prev));
          }
        }}
      >
        <div className="sm:col-span-2">
          <ImageUploader rego={rego} photos={photos} onChange={setPhotos} />
          {renderFieldError("photos")}
        </div>
      </Section>

      <Section
        title="DESCRIPTION & NOTES"
        active={activeSection === "DESCRIPTION & NOTES"}
        onFocusSection={() => setActiveSection("DESCRIPTION & NOTES")}
        onBlurSection={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setActiveSection((prev) => (prev === "DESCRIPTION & NOTES" ? null : prev));
          }
        }}
      >
        <div className="sm:col-span-2">
          <Label>Description (max 2000)</Label>
          <Textarea
            name="description"
            rows={4}
            maxLength={2000}
            defaultValue={vehicle?.description ?? ""}
            className="mt-1 rounded-xl"
          />
        </div>
        <div className="sm:col-span-2">
          <Label>Internal notes (not shown to customers)</Label>
          <Textarea
            name="internalNotes"
            rows={3}
            maxLength={2000}
            defaultValue={vehicle?.internalNotes ?? ""}
            className="mt-1 rounded-xl"
          />
        </div>
      </Section>


      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400 bg-rose-50 p-3.5 text-xs font-medium text-rose-950"
        >
          {error}
        </div>
      )}

      <div className="sticky bottom-0 z-10 flex flex-wrap gap-3 rounded-2xl border border-fog bg-white/95 p-4 shadow-sm backdrop-blur-xs">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-rust px-6 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {saving ? "Saving..." : mode === "create" ? "Create vehicle" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-full border border-fog bg-bone px-5 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-white"
        >
          Cancel
        </button>
      </div>
    
      {pendingSubmitData && typeof document !== "undefined" && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0B3048]/60 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#0B3048]/15 bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-[#0B3048] to-[#0E5468] px-6 py-4 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
                REVIEW CHANGES
              </p>
              <h3 className="mt-0.5 font-display text-lg font-bold">
                Confirm vehicle edits
              </h3>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-6">
              {pendingDiffs.length === 0 ? (
                <p className="text-xs text-stone">No field differences detected.</p>
              ) : (
                <div className="divide-y divide-fog rounded-2xl border border-fog">
                  {pendingDiffs.map((d) => (
                    <div
                      key={d.field}
                      className="grid gap-2 px-4 py-3 text-xs sm:grid-cols-12 sm:items-center"
                    >
                      <span className="font-bold text-[#0B3048] sm:col-span-3">{d.field}</span>
                      <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-mono text-[11px] text-rose-700 line-through sm:col-span-4">
                        {d.before || "—"}
                      </span>
                      <span className="text-center text-stone sm:col-span-1">→</span>
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-800 sm:col-span-4">
                        {d.after || "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-fog bg-[#FAFBFD] px-6 py-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setPendingSubmitData(null);
                  setPendingDiffs([]);
                }}
                className="rounded-full border border-fog bg-white px-4 py-2 text-xs font-semibold text-stone hover:text-ink"
              >
                Back to editing
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  const data = pendingSubmitData;
                  setPendingSubmitData(null);
                  setPendingDiffs([]);
                  if (data) {
                    bypassDiffOnceRef.current = true;
                    formRef.current?.requestSubmit();
                  }
                }}
                className="rounded-full bg-[#0B3048] px-5 py-2 text-xs font-bold text-[#B9F12F] shadow-sm hover:opacity-95 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Apply changes"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
</form>
  );
}
