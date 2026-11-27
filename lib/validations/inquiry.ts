import { z } from "zod";

export const VEHICLE_NEEDS = [
  "People Mover",
  "Van",
  "Ute",
  "Luxury",
  "EV",
  "Long-term",
  "Corporate",
  "Other",
] as const;

export const inquirySchema = z
  .object({
    fullName: z.string().trim().min(1, "Your name is required").max(100),
    phone: z
      .string()
      .trim()
      .min(7, "Phone must be at least 7 digits")
      .max(30, "Phone too long")
      .refine((v) => /^\+?[0-9][0-9\s\-()]{6,25}$/.test(v), {
        message: "Enter a valid phone number (e.g. +64 21 123 4567)",
      }),
    email: z
      .string()
      .trim()
      .max(255)
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
        message: "Enter a valid email",
      }),
    pickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pickup date required"),
    returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Return date required"),
    location: z.enum(["Auckland", "Hamilton"], { message: "Select a location" }),
    vehicleNeed: z.enum(VEHICLE_NEEDS, { message: "Select what you need" }),
    message: z.string().trim().max(500, "Message must be 500 characters or less").optional().or(z.literal("")),
    source: z.string().max(20).optional().or(z.literal("")),
    honeypot: z.string().optional().or(z.literal("")),
  })
  .refine(
    (d) => new Date(d.returnDate) >= new Date(d.pickupDate),
    { message: "Return must be on or after pickup", path: ["returnDate"] },
  );

export type InquiryInput = z.infer<typeof inquirySchema>;
