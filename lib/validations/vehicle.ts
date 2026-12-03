import { z } from "zod";

export const vehicleInputSchema = z.object({
  rego: z.string().trim().min(1, "Rego is required").max(10).transform((v) => v.toUpperCase()),
  vin: z.string().trim().max(32).optional().or(z.literal("")),
  chassisNumber: z.string().trim().max(40).optional().or(z.literal("")),
  make: z.string().trim().min(1, "Make is required").max(50),
  model: z.string().trim().min(1, "Model is required").max(50),
  year: z.coerce.number().int().min(1990).max(new Date().getFullYear() + 1),
  categoryId: z.string().min(1, "Category is required"),
  type: z.string().trim().min(1, "Type is required"),
  colour: z.string().trim().max(30).optional().or(z.literal("")),
  seats: z.coerce.number().int().min(2).max(12),
  doors: z.coerce.number().int().min(2).max(6),
  transmission: z.enum(["Automatic", "Manual"]),
  fuelType: z.enum(["Petrol", "Diesel", "Hybrid", "EV"]),
  locationId: z.string().min(1, "Location is required"),
  status: z.enum(["Available", "On hire", "Maintenance", "Retired"]),
  dailyRate: z.coerce.number().int().min(0),
  weekendRate: z.coerce.number().int().min(0).optional(),
  weeklyRate: z.coerce.number().int().min(0).optional(),
  monthlyRate: z.coerce.number().int().min(0).optional(),
  deposit: z.coerce.number().int().min(0),
  oneWayEligible: z.boolean().default(false),
  insuranceTierIds: z.array(z.string()).min(1, "Select at least one insurance tier"),
  extraIds: z.array(z.string()).default([]),
  photos: z.array(z.string().url()).max(10).default([]),
  description: z.string().max(2000).optional().or(z.literal("")),
  features: z.array(z.string()).default([]),
  odometer: z.coerce.number().int().min(0),
  fuelLevel: z.enum(["Empty", "1/8", "2/8", "3/8", "4/8", "5/8", "6/8", "7/8", "Full"]),
  wofExpiry: z.string().min(1, "WOF expiry is required"),
  regoExpiry: z.string().min(1, "Registration expiry is required"),
  serviceDueDate: z.string().min(1, "Service due date is required"),
  serviceDueOdometer: z.coerce.number().int().min(0).optional(),
  inspectionExpiry: z.string().optional().or(z.literal("")),
  purchaseDate: z.string().optional().or(z.literal("")),
  purchasePrice: z.coerce.number().int().min(0).optional(),
  currentValue: z.coerce.number().int().min(0).optional(),
  internalNotes: z.string().max(2000).optional().or(z.literal("")),
});

export type VehicleInput = z.infer<typeof vehicleInputSchema>;

export function dollarsToCents(dollars: string | number | undefined): number | undefined {
  if (dollars === undefined || dollars === "") return undefined;
  const n = typeof dollars === "number" ? dollars : parseFloat(dollars);
  if (!Number.isFinite(n)) return undefined;
  return Math.round(n * 100);
}
