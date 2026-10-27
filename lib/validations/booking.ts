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
      dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth required"),
      licenceNumber: z
        .string()
        .trim()
        .min(5, "Licence number must be at least 5 characters")
        .max(20, "Licence number too long (max 20)"),
      licenceCountry: z.string().trim().min(1).max(50).default("NZ"),
      licenceClass: z.enum(["Full", "Restricted", "International"]),
      licenceExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Licence expiry required"),
      address1: z.string().trim().min(1, "Address required").max(200),
      address2: z.string().max(200).optional().or(z.literal("")),
      city: z.string().trim().min(1, "City required").max(100),
      postcode: z.string().trim().min(1, "Postcode required").max(20),
      country: z.string().trim().min(1).max(50).default("NZ"),
    })
    .refine(
      (d) => {
        const dob = new Date(d.dob);
        return !isNaN(dob.getTime());
      },
      { message: "Enter a valid date of birth", path: ["dob"] },
    )
    .refine(
      (d) => {
        const dob = new Date(d.dob);
        if (isNaN(dob.getTime())) return false;
        const cutoff = new Date();
        cutoff.setFullYear(cutoff.getFullYear() - minAge);
        return dob <= cutoff;
      },
      { message: `Driver must be at least ${minAge} years old`, path: ["dob"] },
    )
    .refine(
      (d) => {
        const exp = new Date(d.licenceExpiry);
        return !isNaN(exp.getTime());
      },
      { message: "Enter a valid licence expiry date", path: ["licenceExpiry"] },
    )
    .refine((d) => new Date(d.licenceExpiry) > new Date(), {
      message: "Licence has expired",
      path: ["licenceExpiry"],
    });
}

// Backwards-compat default (20). Prefer `makeDriverSchema(await getMinDriverAge())`.
export const driverSchema = makeDriverSchema(20);
export const driver2Schema = driverSchema;
export type DriverInput = z.infer<typeof driverSchema>;

export const reviewSchema = z.object({
  acceptTerms: z.literal(true, { message: "You must accept the terms" }),
  acceptCancellation: z.literal(true, { message: "You must accept the cancellation policy" }),
});
