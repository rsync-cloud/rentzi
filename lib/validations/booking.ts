import { z } from "zod";

const PHONE_RE = /^\+?[0-9][0-9\s\-()]{6,25}$/;

export function makeDriverSchema(minAge: number) {
  return z
    .object({
      firstName: z.string().trim().min(1, "First name required").max(50),
      lastName: z.string().trim().min(1, "Last name required").max(50),
      email: z.string().trim().email("Valid email required"),
      phone: z
        .string()
        .trim()
        .min(7, "Phone must be at least 7 digits")
        .max(30, "Phone too long")
        .refine((v) => PHONE_RE.test(v), {
          message: "Enter a valid phone number (e.g. +64 21 123 4567 or 021 123 4567)",
        }),
      licenceNumber: z
        .string()
        .trim()
        .min(5, "Licence number must be at least 5 characters")
        .max(20, "Licence number too long (max 20)"),
      // Optional fields - collected if the customer knows them, otherwise
      // verified in person at pickup. DOB and licence expiry, if provided,
      // are still validated for correctness.
      dob: z
        .string()
        .trim()
        .optional()
        .or(z.literal(""))
        .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
          message: "Enter a valid date of birth (YYYY-MM-DD)",
        }),
      licenceCountry: z.string().trim().max(50).optional().or(z.literal("")),
      licenceClass: z
        .enum(["Full", "Restricted", "International"])
        .optional()
        .or(z.literal("")),
      licenceExpiry: z
        .string()
        .trim()
        .optional()
        .or(z.literal(""))
        .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
          message: "Enter a valid licence expiry date (YYYY-MM-DD)",
        }),
      address1: z.string().trim().max(200).optional().or(z.literal("")),
      address2: z.string().max(200).optional().or(z.literal("")),
      city: z.string().trim().max(100).optional().or(z.literal("")),
      postcode: z.string().trim().max(20).optional().or(z.literal("")),
      country: z.string().trim().max(50).optional().or(z.literal("")),
    })
    .refine(
      (d) => {
        if (!d.dob) return true;
        const dob = new Date(d.dob);
        if (isNaN(dob.getTime())) return true; // format already validated
        const cutoff = new Date();
        cutoff.setFullYear(cutoff.getFullYear() - minAge);
        return dob <= cutoff;
      },
      { message: `Driver must be at least ${minAge} years old`, path: ["dob"] },
    )
    .refine(
      (d) => {
        if (!d.licenceExpiry) return true;
        return new Date(d.licenceExpiry) > new Date();
      },
      { message: "Licence has expired", path: ["licenceExpiry"] },
    );
}

// Backwards-compat default (20). Prefer `makeDriverSchema(await getMinDriverAge())`.
export const driverSchema = makeDriverSchema(20);
export const driver2Schema = driverSchema;
export type DriverInput = z.infer<typeof driverSchema>;

export const reviewSchema = z.object({
  acceptTerms: z.literal(true, { message: "You must accept the terms" }),
  acceptCancellation: z.literal(true, { message: "You must accept the cancellation policy" }),
});
