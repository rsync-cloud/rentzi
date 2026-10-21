"use server";

import { prisma } from "@/lib/prisma";
import { quickLeadSchema, categoryToVehicleNeed } from "@/lib/validations/lead";

export type LeadFormState =
  | { ok: true; phone: string }
  | { ok: false; error: string }
  | null;

function tomorrow(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

function parseDate(s: string | undefined): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function submitQuickLead(
  _prev: LeadFormState,
  formData: FormData,
): Promise<LeadFormState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    pickupDate: String(formData.get("pickupDate") ?? ""),
    returnDate: String(formData.get("returnDate") ?? ""),
    message: String(formData.get("message") ?? ""),
    ctxCategoryName: String(formData.get("ctxCategoryName") ?? ""),
    ctxCategorySlug: String(formData.get("ctxCategorySlug") ?? ""),
    ctxLocation: String(formData.get("ctxLocation") ?? ""),
    ctxTransmission: String(formData.get("ctxTransmission") ?? ""),
    ctxSeats: String(formData.get("ctxSeats") ?? ""),
    website: String(formData.get("website") ?? ""),
  };

  // Honeypot: silently succeed so bots don't learn
  if (raw.website) {
    return { ok: true, phone: raw.phone };
  }

  const parsed = quickLeadSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const pickup = parseDate(d.pickupDate) ?? tomorrow();
  const returnD = parseDate(d.returnDate) ?? new Date(pickup.getTime() + 86400000);

  if (returnD <= pickup) {
    return { ok: false, error: "Return date must be after pickup date." };
  }

  // Build filter context for the admin inbox
  const ctx: string[] = [];
  if (d.ctxCategoryName) ctx.push(`category=${d.ctxCategoryName}`);
  if (d.ctxLocation) ctx.push(`location=${d.ctxLocation}`);
  if (d.ctxTransmission) ctx.push(`transmission=${d.ctxTransmission}`);
  if (d.ctxSeats) ctx.push(`seats=${d.ctxSeats}+`);

  const datesProvided = d.pickupDate && d.returnDate;
  const notesLines = [
    "Express EOI — submitted from fleet empty state.",
    ctx.length > 0 ? `Filters applied: ${ctx.join(", ")}` : "No filters applied.",
    datesProvided ? "Customer specified preferred dates." : "Dates not specified — confirm on callback.",
  ];

  await prisma.lead.create({
    data: {
      fullName: d.fullName,
      phone: d.phone,
      email: d.email || null,
      pickupDate: pickup,
      returnDate: returnD,
      location: d.ctxLocation || "Auckland",
      vehicleNeed: categoryToVehicleNeed(d.ctxCategorySlug),
      message: d.message || null,
      notes: notesLines.join("\n"),
      status: "New",
    },
  });

  return { ok: true, phone: d.phone };
}
