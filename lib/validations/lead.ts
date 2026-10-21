import { z } from "zod";

export const quickLeadSchema = z.object({
  fullName: z.string().trim().min(1, "Name is required").max(100),
  phone: z.string().trim().min(6, "A valid phone is required").max(30),
  email: z
    .string()
    .trim()
    .max(255)
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email"),
  pickupDate: z.string().optional().or(z.literal("")),
  returnDate: z.string().optional().or(z.literal("")),
  message: z.string().trim().max(500).optional().or(z.literal("")),
  // Context (from URL/current page)
  ctxCategoryName: z.string().max(100).optional().or(z.literal("")),
  ctxCategorySlug: z.string().max(100).optional().or(z.literal("")),
  ctxLocation: z.string().max(100).optional().or(z.literal("")),
  ctxTransmission: z.string().max(50).optional().or(z.literal("")),
  ctxSeats: z.string().max(10).optional().or(z.literal("")),
  // Honeypot
  website: z.string().optional().or(z.literal("")),
});

export type QuickLeadInput = z.infer<typeof quickLeadSchema>;

const CATEGORY_TO_NEED: Record<string, string> = {
  "ute": "Ute",
  "van": "Van",
  "ev": "EV",
  "luxury": "Luxury",
};

export function categoryToVehicleNeed(slug?: string): string {
  if (!slug) return "Other";
  return CATEGORY_TO_NEED[slug] ?? "Other";
}
