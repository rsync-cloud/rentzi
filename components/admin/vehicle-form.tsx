"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Vehicle, VehicleCategory, Location, InsuranceTier, Extra } from "@prisma/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea, Checkbox } from "@/components/ui/form";
import { ImageUploader } from "@/components/admin/image-uploader";
import { FieldHint } from "@/components/ui/field-hint";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <p className="eyebrow mb-4 text-stone">{title}</p>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function VehicleForm({ categories, locations, tiers, extras, vehicle, mode }: Props) {
  const router = useRouter();
  const [photos, setPhotos] = useState<string[]>(vehicle?.photos ?? []);
  const [error, setError] = useState<string | null>(null);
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

  const categoryOptions: DropdownOption[] = categories.map((c) => ({
    value: c.id,
    label: c.name,
  }));
  const locationOptions: DropdownOption[] = locations.map((l) => ({
    value: l.id,
    label: l.name,
  }));

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const fd = new FormData(e.currentTarget);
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
        dailyRate: fd.get("dailyRate"),
        weekendRate: fd.get("weekendRate") || undefined,
        weeklyRate: fd.get("weeklyRate") || undefined,
        monthlyRate: fd.get("monthlyRate") || undefined,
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

      const res =
        mode === "create"
          ? await createVehicle(payload)
          : await updateVehicle(vehicle!.id, payload);

      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/admin/vehicles/${res.id}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Section title="IDENTITY">
        <div>
          <Label required>
            Rego{" "}
            <FieldHint text="The vehicle plate, e.g. MBK421. Uppercase letters and numbers only. Must be unique among active vehicles." />
          </Label>
          <Input
            name="rego"
            required
            maxLength={10}
            value={rego}
            onChange={(e) => setRego(e.target.value.toUpperCase())}
            className="mt-1 rounded-xl uppercase"
          />
        </div>
        <div>
          <Label required>Year</Label>
          <Input
            name="year"
            type="number"
            required
            defaultValue={vehicle?.year ?? new Date().getFullYear()}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label required>Make</Label>
          <Input
            name="make"
            required
            defaultValue={vehicle?.make}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label required>Model</Label>
          <Input
            name="model"
            required
            defaultValue={vehicle?.model}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label required>Category</Label>
          <div className="mt-1">
            <CustomDropdown
              ariaLabel="Vehicle category"
              value={categoryId}
              options={categoryOptions}
              onChange={setCategoryId}
            />
          </div>
        </div>
        <div>
          <Label required>Type</Label>
          <Input
            name="type"
            required
            defaultValue={vehicle?.type}
            placeholder="Sedan, SUV, Ute..."
            className="mt-1 rounded-xl"
          />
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

      <Section title="SPECIFICATIONS">
        <div>
          <Label required>Seats (2-12)</Label>
          <Input
            name="seats"
            type="number"
            min={2}
            max={12}
            required
            defaultValue={vehicle?.seats}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label required>Doors (2-6)</Label>
          <Input
            name="doors"
            type="number"
            min={2}
            max={6}
            required
            defaultValue={vehicle?.doors}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label required>Transmission</Label>
          <div className="mt-1">
            <CustomDropdown
              ariaLabel="Transmission"
              value={transmission}
              options={TRANSMISSION_OPTIONS}
              onChange={setTransmission}
            />
          </div>
        </div>
        <div>
          <Label required>Fuel type</Label>
          <div className="mt-1">
            <CustomDropdown
              ariaLabel="Fuel type"
              value={fuelType}
              options={FUEL_TYPE_OPTIONS}
              onChange={setFuelType}
            />
          </div>
        </div>
        <div className="sm:col-span-2">
          <Label>Features (one per line)</Label>
          <Textarea
            name="features"
            rows={4}
            defaultValue={vehicle?.features.join("\n")}
            placeholder={"Bluetooth\nReversing camera"}
            className="mt-1 rounded-xl"
          />
        </div>
      </Section>

      <Section title="RATES (NZD)">
        <div>
          <Label required>Daily rate</Label>
          <Input
            name="dailyRate"
            type="number"
            min={0}
            required
            defaultValue={vehicle ? vehicle.dailyRate / 100 : undefined}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>Weekend rate</Label>
          <Input
            name="weekendRate"
            type="number"
            min={0}
            defaultValue={vehicle?.weekendRate ? vehicle.weekendRate / 100 : undefined}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>
            Weekly rate{" "}
            <FieldHint text="Optional. Applied when a customer books 7+ days. Leave blank to use the standard 7 x daily rate." />
          </Label>
          <Input
            name="weeklyRate"
            type="number"
            min={0}
            defaultValue={vehicle?.weeklyRate ? vehicle.weeklyRate / 100 : undefined}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>
            Monthly rate{" "}
            <FieldHint text="Optional. Applied for 28+ day rentals. Leave blank to use weekly rate x weeks." />
          </Label>
          <Input
            name="monthlyRate"
            type="number"
            min={0}
            defaultValue={vehicle?.monthlyRate ? vehicle.monthlyRate / 100 : undefined}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label required>
            Deposit{" "}
            <FieldHint text="Bond held at pickup. Refunded on safe return. Amount depends on the insurance tier chosen by the customer." />
          </Label>
          <Input
            name="deposit"
            type="number"
            min={0}
            required
            defaultValue={vehicle ? vehicle.deposit / 100 : 0}
            className="mt-1 rounded-xl"
          />
        </div>
      </Section>

      <Section title="LOCATION & STATUS">
        <div>
          <Label required>Location</Label>
          <div className="mt-1">
            <CustomDropdown
              ariaLabel="Location"
              value={locationId}
              options={locationOptions}
              onChange={setLocationId}
            />
          </div>
        </div>
        <div>
          <Label required>Status</Label>
          <div className="mt-1">
            <CustomDropdown
              ariaLabel="Status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={setStatus}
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

      <Section title="COMPLIANCE">
        <div>
          <Label required>Odometer (km)</Label>
          <Input
            name="odometer"
            type="number"
            min={0}
            required
            defaultValue={vehicle?.odometer ?? 0}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label required>Fuel level</Label>
          <div className="mt-1">
            <CustomDropdown
              ariaLabel="Fuel level"
              value={fuelLevel}
              options={FUEL_LEVEL_OPTIONS}
              onChange={(val) => setFuelLevel(normalizeFuelLevel(val) ?? ("Full" as FuelLevel))}
            />
          </div>
        </div>
        <div>
          <Label required>
            WOF expiry{" "}
            <FieldHint text="Warrant of Fitness expiry date. Vehicles without a current WOF cannot legally be hired." />
          </Label>
          <div className="mt-1">
            <DatePicker
              ariaLabel="WOF expiry"
              value={wofExpiry}
              onChange={setWofExpiry}
              mode="dob"
              align="left"
            />
          </div>
        </div>
        <div>
          <Label required>
            Registration expiry{" "}
            <FieldHint text="NZ vehicle registration (rego) expiry date." />
          </Label>
          <div className="mt-1">
            <DatePicker
              ariaLabel="Registration expiry"
              value={regoExpiry}
              onChange={setRegoExpiry}
              mode="dob"
              align="left"
            />
          </div>
        </div>
        <div>
          <Label required>
            Service due{" "}
            <FieldHint text="Date of next scheduled service." />
          </Label>
          <div className="mt-1">
            <DatePicker
              ariaLabel="Service due date"
              value={serviceDueDate}
              onChange={setServiceDueDate}
              mode="dob"
              align="left"
            />
          </div>
        </div>
        <div>
          <Label required>
            Service due odometer{" "}
            <FieldHint text="Odometer reading at which the next service is due." />
          </Label>
          <Input
            name="serviceDueOdometer"
            type="number"
            min={0}
            defaultValue={vehicle?.serviceDueOdometer ?? undefined}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label>
            Inspection expiry{" "}
            <FieldHint text="Optional Certificate of Fitness (COF) or independent inspection expiry." />
          </Label>
          <div className="mt-1">
            <DatePicker
              ariaLabel="Inspection expiry"
              value={inspectionExpiry}
              onChange={setInspectionExpiry}
              mode="dob"
              align="left"
            />
          </div>
        </div>
      </Section>

      <Section title="INSURANCE & EXTRAS">
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone">
            Insurance tiers eligible (at least 1)
          </legend>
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

      <Section title="PURCHASE & VALUATION">
        <div>
          <Label>Purchase date</Label>
          <div className="mt-1">
            <DatePicker
              ariaLabel="Purchase date"
              value={purchaseDate}
              onChange={setPurchaseDate}
              mode="dob"
              align="left"
            />
          </div>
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

      <Section title="PHOTOS">
        <div className="sm:col-span-2">
          <ImageUploader rego={rego} photos={photos} onChange={setPhotos} />
        </div>
      </Section>

      <Section title="DESCRIPTION & NOTES">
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
    </form>
  );
}
