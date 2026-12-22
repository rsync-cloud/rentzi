import { z } from "zod";

export const NZ_TIME_ZONE = "Pacific/Auckland";

export const adminDriverSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Valid email is required").max(160),
  phone: z
    .string()
    .trim()
    .min(7, "Phone number is required")
    .max(30)
    .regex(/^[+]?[0-9][0-9 \-()]{5,26}$/, "Enter a valid phone number"),
  dob: z.string().trim().optional().default(""),
  licenceNumber: z.string().trim().min(2, "Licence number is required").max(40),
  licenceCountry: z.string().trim().min(2).max(4).default("NZ"),
  licenceClass: z.string().trim().max(30).optional().default(""),
  licenceExpiry: z.string().trim().min(4, "Licence expiry is required").max(20),
  address1: z.string().trim().max(160).optional().default(""),
  address2: z.string().trim().max(160).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  postcode: z.string().trim().max(24).optional().default(""),
  country: z.string().trim().max(4).default("NZ"),
});

export type AdminDriverInput = z.infer<typeof adminDriverSchema>;

export type AdminPaymentMode =
  | "later"
  | "offline_pos"
  | "cash"
  | "bank_transfer"
  | "manual_adjustment";

export type VehicleScheduleBounds = {
  lastDropOffLabel: string;
  nextPickupLabel: string;
};

export function formatNzShortDateTime(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "-";

  const parts = new Intl.DateTimeFormat("en-NZ", {
    timeZone: NZ_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }).formatToParts(d);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  if (!map.hour || !map.minute || !map.day || !map.month || !map.year) return "-";
  return `${map.hour}:${map.minute} ${map.day}/${map.month}/${map.year}`;
}

export function isBackdatedPickup(pickupAt: Date, nowMs = Date.now()): boolean {
  return pickupAt.getTime() < nowMs - 60_000;
}

export function normalizeDriverRecord(raw: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") {
      const trimmed = v.trim();
      if (trimmed.length > 0) out[k] = trimmed;
    }
  }
  return out;
}
