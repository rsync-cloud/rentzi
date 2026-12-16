"use server";

import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(50),
  lastName: z.string().trim().min(1, "Last name is required").max(50),
  phone: z
    .string()
    .trim()
    .min(1, "Phone is required")
    .refine((v) => v.replace(/\D/g, "").length >= 7, { message: "Phone must have at least 7 digits" })
    .refine((v) => v.length <= 30, { message: "Phone is too long (max 30 characters)" }),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  licenceNumber: z.string().trim().max(20).optional().or(z.literal("")),
  licenceCountry: z.string().trim().max(50).default("NZ"),
  licenceClass: z.enum(["Full", "Restricted", "International"]).optional(),
  licenceExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  address1: z.string().trim().max(200).optional().or(z.literal("")),
  address2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  postcode: z.string().trim().max(20).optional().or(z.literal("")),
  country: z.string().trim().max(50).default("NZ"),
});

export type ProfileFieldError = { field: string; message: string };

function toValidDate(iso?: string): Date | null {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function saveProfile(input: unknown): Promise<
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: ProfileFieldError[] }
> {
  const auth = await requireCustomer();
  if (!auth.ok) {
    return {
      ok: false,
      error:
        auth.reason === "unauthenticated"
          ? "Session expired. Please refresh and sign in again."
          : "This account has been closed. Contact us at hello@rentzi.co.nz.",
    };
  }
  if (!auth.customer) {
    return { ok: false, error: "Could not load your profile. Please refresh." };
  }

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: ProfileFieldError[] = parsed.error.issues.map((i) => ({
      field: i.path[0]?.toString() ?? "general",
      message: i.message,
    }));
    return { ok: false, error: fieldErrors.map((e) => e.message).join(". "), fieldErrors };
  }
  const d = parsed.data;

  try {
    await prisma.customer.update({
      where: { id: auth.customer.id },
      data: {
        firstName: d.firstName,
        lastName: d.lastName,
        phone: d.phone,
        dob: toValidDate(d.dob),
        licenceNumber: d.licenceNumber || null,
        licenceCountry: d.licenceCountry,
        licenceClass: d.licenceClass ?? null,
        licenceExpiry: toValidDate(d.licenceExpiry),
        address1: d.address1 || null,
        address2: d.address2 || null,
        city: d.city || null,
        postcode: d.postcode || null,
        country: d.country,
      },
    });
    revalidatePath("/account/profile");
    revalidatePath("/account");
    return { ok: true };
  } catch (err) {
    console.error("[saveProfile] failed:", err);
    return { ok: false, error: "Could not save your profile. Please check your details and try again." };
  }
}
