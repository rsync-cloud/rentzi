import { z } from "zod";

export const quoteSchema = z
  .object({
    fullName: z.string().trim().min(1, "Your name is required").max(100),
    email: z.string().trim().email("Valid email is required"),
    phone: z
      .string()
      .trim()
      .min(7, "Phone must be at least 7 digits")
      .max(30, "Phone too long")
      .refine((v) => /^\+?[0-9][0-9\s\-()]{6,25}$/.test(v), {
        message: "Enter a valid phone number (e.g. +64 21 123 4567)",
      }),
    pickupLocation: z.enum(["Auckland", "Hamilton"]),
    returnLocation: z.enum(["Auckland", "Hamilton"]),
    pickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pickup date required"),
    pickupTime: z.string().regex(/^\d{2}:\d{2}$/, "Pickup time required"),
    returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Return date required"),
    returnTime: z.string().regex(/^\d{2}:\d{2}$/, "Return time required"),
    categorySlug: z.string().trim().min(1, "Category required"),
    honeypot: z.string().optional().or(z.literal("")),
  })
  .refine(
    (d) => new Date(d.returnDate) >= new Date(d.pickupDate),
    { message: "Return must be on or after pickup", path: ["returnDate"] },
  )
  .refine((d) => d.pickupDate !== d.returnDate || d.returnTime > d.pickupTime, {
    message: "Return time must be later than pickup time for same-day rentals",
    path: ["returnTime"],
  });

export type QuoteInput = z.infer<typeof quoteSchema>;
