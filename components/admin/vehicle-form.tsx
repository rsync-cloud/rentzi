"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Vehicle, VehicleCategory, Location, InsuranceTier, Extra } from "@prisma/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, Textarea, Checkbox } from "@/components/ui/form";
import { ImageUploader } from "@/components/admin/image-uploader";
import { FieldHint } from "@/components/ui/field-hint";
import { createVehicle, updateVehicle } from "@/app/(admin)/admin/(shell)/vehicles/actions";

type Props = {
  categories: VehicleCategory[];
  locations: Location[];
  tiers: InsuranceTier[];
  extras: Extra[];
  vehicle?: Vehicle;
  mode: "create" | "edit";
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-sm border border-fog bg-white p-6">
      <h2 className="mb-4 text-lg text-ink">{title}</h2>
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
        categoryId: fd.get("categoryId"),
        type: fd.get("type"),
        colour: fd.get("colour") ?? "",
        seats: fd.get("seats"),
        doors: fd.get("doors"),
        transmission: fd.get("transmission"),
        fuelType: fd.get("fuelType"),
        locationId: fd.get("locationId"),
        status: fd.get("status"),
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
        features: String(fd.get("features") ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
        odometer: fd.get("odometer"),
        fuelLevel: fd.get("fuelLevel"),
        wofExpiry: fd.get("wofExpiry"),
        regoExpiry: fd.get("regoExpiry"),
        serviceDueDate: fd.get("serviceDueDate"),
        serviceDueOdometer: fd.get("serviceDueOdometer") || undefined,
        inspectionExpiry: fd.get("inspectionExpiry") || "",
        purchaseDate: fd.get("purchaseDate") || "",
        purchasePrice: fd.get("purchasePrice") || undefined,
        currentValue: fd.get("currentValue") || undefined,
        initialExpenseAmount: fd.get("initialExpenseAmount") || undefined,
        initialExpenseNotes: fd.get("initialExpenseNotes") ?? "",
        internalNotes: fd.get("internalNotes") ?? "",
      };

      const res = mode === "create"
        ? await createVehicle(payload)
        : await updateVehicle(vehicle!.id, payload);

      if (!res.ok) { setError(res.error); return; }
      router.push(`/admin/vehicles/${res.id}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Section title="Identity">
        <div>
          <Label required>Rego <FieldHint text="The vehicle plate, e.g. MBK421. Uppercase letters and numbers only. Must be unique among active vehicles." /></Label>
          <Input name="rego" required maxLength={10} defaultValue={vehicle?.rego} onChange={(e) => setRego(e.target.value.toUpperCase())} className="uppercase" />
        </div>
        <div><Label required>Year</Label><Input name="year" type="number" required defaultValue={vehicle?.year ?? new Date().getFullYear()} /></div>
        <div><Label required>Make</Label><Input name="make" required defaultValue={vehicle?.make} /></div>
        <div><Label required>Model</Label><Input name="model" required defaultValue={vehicle?.model} /></div>
        <div>
          <Label required>Category</Label>
          <Select name="categoryId" required defaultValue={vehicle?.categoryId}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
        <div>
          <Label required>Type</Label>
          <Input name="type" required defaultValue={vehicle?.type} placeholder="Sedan, SUV, Ute…" />
        </div>
        <div><Label>Colour</Label><Input name="colour" defaultValue={vehicle?.colour ?? ""} /></div>
        <div><Label>VIN</Label><Input name="vin" maxLength={32} defaultValue={vehicle?.vin ?? ""} placeholder="Vehicle Identification Number" /></div>
        <div><Label>Chassis number</Label><Input name="chassisNumber" maxLength={40} defaultValue={vehicle?.chassisNumber ?? ""} placeholder="Chassis / frame number" /></div>
      </Section>

      <Section title="Specifications">
        <div><Label required>Seats (2-12)</Label><Input name="seats" type="number" min={2} max={12} required defaultValue={vehicle?.seats} /></div>
        <div><Label required>Doors (2-6)</Label><Input name="doors" type="number" min={2} max={6} required defaultValue={vehicle?.doors} /></div>
        <div>
          <Label required>Transmission</Label>
          <Select name="transmission" required defaultValue={vehicle?.transmission}>
            <option>Automatic</option><option>Manual</option>
          </Select>
        </div>
        <div>
          <Label required>Fuel type</Label>
          <Select name="fuelType" required defaultValue={vehicle?.fuelType}>
            <option>Petrol</option><option>Diesel</option><option>Hybrid</option><option>EV</option>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Label>Features (one per line)</Label>
          <Textarea name="features" rows={4} defaultValue={vehicle?.features.join("\n")} placeholder="Bluetooth&#10;Reversing camera" />
        </div>
      </Section>

      <Section title="Rates (NZD)">
        <div><Label required>Daily rate</Label><Input name="dailyRate" type="number" min={0} required defaultValue={vehicle ? vehicle.dailyRate / 100 : undefined} /></div>
        <div><Label>Weekend rate</Label><Input name="weekendRate" type="number" min={0} defaultValue={vehicle?.weekendRate ? vehicle.weekendRate / 100 : undefined} /></div>
        <div><Label>Weekly rate <FieldHint text="Optional. Applied when a customer books 7+ days. Leave blank to use the standard 7 × daily rate." /></Label><Input name="weeklyRate" type="number" min={0} defaultValue={vehicle?.weeklyRate ? vehicle.weeklyRate / 100 : undefined} /></div>
        <div><Label>Monthly rate <FieldHint text="Optional. Applied for 28+ day rentals. Leave blank to use weekly rate × weeks." /></Label><Input name="monthlyRate" type="number" min={0} defaultValue={vehicle?.monthlyRate ? vehicle.monthlyRate / 100 : undefined} /></div>
        <div><Label required>Deposit <FieldHint text="Bond held at pickup. Refunded on safe return. Amount depends on the insurance tier chosen by the customer." /></Label><Input name="deposit" type="number" min={0} required defaultValue={vehicle ? vehicle.deposit / 100 : 0} /></div>
      </Section>

      <Section title="Location & status">
        <div>
          <Label required>Location</Label>
          <Select name="locationId" required defaultValue={vehicle?.locationId}>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        </div>
        <div>
          <Label required>Status</Label>
          <Select name="status" required defaultValue={vehicle?.status ?? "Available"}>
            <option>Available</option><option>On hire</option><option>Maintenance</option><option>Retired</option>
          </Select>
        </div>
        <label className="flex items-center gap-2 sm:col-span-2 opacity-80">
          <input type="hidden" name="oneWayEligible" value="on" />
          <Checkbox name="oneWayEligibleDisplay" checked={true} disabled />
          <span className="text-sm text-ink">One-way eligible (Auckland ↔ Hamilton) <FieldHint text="Enabled automatically for all vehicles so customers can pick up and drop off at either location." /></span>
        </label>
      </Section>

      <Section title="Compliance">
        <div><Label required>Odometer (km)</Label><Input name="odometer" type="number" min={0} required defaultValue={vehicle?.odometer ?? 0} /></div>
        <div>
          <Label required>Fuel level</Label>
          <Select name="fuelLevel" required defaultValue={vehicle?.fuelLevel ?? "Full"}>
            <option>Empty</option><option>Quarter</option><option>Half</option><option>Three-Quarter</option><option>Full</option>
          </Select>
        </div>
        <div><Label required>WOF expiry <FieldHint text="Warrant of Fitness expiry date. Vehicles without a current WOF cannot legally be hired. Admin dashboard will warn you 30 days before this date." /></Label><Input name="wofExpiry" type="date" required defaultValue={vehicle?.wofExpiry?.toISOString().slice(0, 10)} /></div>
        <div><Label required>Registration expiry <FieldHint text="NZ vehicle registration (rego) expiry. Usually renewed annually. Warning shown 30 days before." /></Label><Input name="regoExpiry" type="date" required defaultValue={vehicle?.regoExpiry?.toISOString().slice(0, 10)} /></div>
        <div><Label required>Service due <FieldHint text="Date of next scheduled service. Also set a service-due odometer below - whichever comes first triggers a reminder." /></Label><Input name="serviceDueDate" type="date" required defaultValue={vehicle?.serviceDueDate?.toISOString().slice(0, 10)} /></div>
        <div><Label required>Service due odometer <FieldHint text="Odometer reading at which the next service is due. Leave blank if you only track by date." /></Label><Input name="serviceDueOdometer" type="number" min={0} defaultValue={vehicle?.serviceDueOdometer ?? undefined} /></div>
        <div><Label>Inspection expiry <FieldHint text="Optional. Certificate of Fitness (COF) or independent inspection expiry - only needed for certain vehicle classes." /></Label><Input name="inspectionExpiry" type="date" defaultValue={vehicle?.inspectionExpiry?.toISOString().slice(0, 10) ?? ""} /></div>
      </Section>

      <Section title="Insurance & extras">
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-medium text-stone">Insurance tiers eligible (≥1)</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {tiers.map((t) => (
              <label key={t.id} className="flex items-center gap-2">
                <Checkbox name="insuranceTierIds" value={t.id} defaultChecked={vehicle?.insuranceTiers.includes(t.id) ?? true} />
                <span className="text-sm text-ink">{t.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-medium text-stone">Extras eligible</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {extras.map((x) => (
              <label key={x.id} className="flex items-center gap-2">
                <Checkbox name="extraIds" value={x.id} defaultChecked={vehicle?.extras.includes(x.id) ?? true} />
                <span className="text-sm text-ink">{x.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section title="Purchase &amp; valuation">
        <div><Label>Purchase date</Label><Input name="purchaseDate" type="date" defaultValue={vehicle?.purchaseDate?.toISOString().slice(0, 10) ?? ""} /></div>
        <div><Label>Purchase price (NZD)</Label><Input name="purchasePrice" type="number" min={0} step="0.01" defaultValue={vehicle?.purchasePrice ? vehicle.purchasePrice / 100 : undefined} /></div>
        <div><Label>Current value (NZD)</Label><Input name="currentValue" type="number" min={0} step="0.01" defaultValue={vehicle?.currentValue ? vehicle.currentValue / 100 : undefined} /></div>
        <div><Label>Initial expenses (NZD) <FieldHint text="Optional upfront or setup expenses recorded against this vehicle (e.g. compliance, grooming, accessories)." /></Label><Input name="initialExpenseAmount" type="number" min={0} step="0.01" placeholder="0.00" /></div>
        <div><Label>Expense notes</Label><Input name="initialExpenseNotes" placeholder="Optional note for expense entry" /></div>
      </Section>

      <Section title="Photos">
        <div className="sm:col-span-2">
          <ImageUploader rego={rego} photos={photos} onChange={setPhotos} />
        </div>
      </Section>

      <Section title="Description & notes">
        <div className="sm:col-span-2">
          <Label>Description (max 2000)</Label>
          <Textarea name="description" rows={4} maxLength={2000} defaultValue={vehicle?.description ?? ""} />
        </div>
        <div className="sm:col-span-2">
          <Label>Internal notes (not shown to customers)</Label>
          <Textarea name="internalNotes" rows={3} maxLength={2000} defaultValue={vehicle?.internalNotes ?? ""} />
        </div>
      </Section>

      {error && (
        <div className="rounded-sm border border-error/40 bg-error/10 p-3 text-sm text-error">
          {error}
        </div>
      )}

      <div className="sticky bottom-0 flex gap-3 border-t border-fog bg-bone py-4">
        <button
          type="submit"
          disabled={saving}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
        >
          {saving ? "Saving…" : mode === "create" ? "Create vehicle" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
