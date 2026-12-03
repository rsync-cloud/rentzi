"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { quoteSchema } from "@/lib/validations/quote";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { computePricing, computeDays } from "@/lib/pricing";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { getQuoteValidityDays } from "@/lib/settings";

function makeReference(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "Q";
  for (let i = 0; i < 7; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export type QuoteState = { ok: false; error: string } | null;

export async function submitQuote(
  _prev: QuoteState,
  formData: FormData,
): Promise<QuoteState> {
  const h = await headers();
  const ip = await getClientIp(h);

  // 3 quotes per IP per hour
  const limit = await checkRateLimit(`quote:${ip}`, 3, 3_600_000);
  if (!limit.ok) {
    return { ok: false, error: "Too many quote requests. Please try again later." };
  }

  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    pickupLocation: String(formData.get("pickupLocation") ?? ""),
    returnLocation: String(formData.get("returnLocation") ?? ""),
    pickupDate: String(formData.get("pickupDate") ?? ""),
    pickupTime: String(formData.get("pickupTime") ?? ""),
    returnDate: String(formData.get("returnDate") ?? ""),
    returnTime: String(formData.get("returnTime") ?? ""),
    categorySlug: String(formData.get("categorySlug") ?? ""),
    honeypot: String(formData.get("honeypot") ?? ""),
  };

  if (raw.honeypot) {
    redirect("/quote?sent=1");
  }

  const parsed = quoteSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  // Look up category
  const category = await prisma.vehicleCategory.findUnique({ where: { slug: d.categorySlug } });
  if (!category) {
    return { ok: false, error: "Category not found. Please refresh and try again." };
  }

  const pickupAt = nzDateTimeToUtc(d.pickupDate, d.pickupTime);
  const returnAt = nzDateTimeToUtc(d.returnDate, d.returnTime);

  const now = new Date();
  const todayNz = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  if (d.pickupDate < todayNz) {
    return {
      ok: false,
      error: "Pickup date is in the past. Please choose today or a future pickup date.",
    };
  }

  if (d.pickupDate === todayNz && pickupAt < now) {
    return {
      ok: false,
      error:
        "Selected pickup time for today has already passed in NZ time. Please choose a later pickup time or a future pickup date.",
    };
  }

  if (returnAt <= pickupAt) {
    return {
      ok: false,
      error:
        "Return date and time must be after pickup date and time. Please update your return time or date.",
    };
  }

  // Look up locations for OOH
  const [pickupLoc, returnLoc] = await Promise.all([
    prisma.location.findFirst({ where: { name: d.pickupLocation, active: true } }),
    prisma.location.findFirst({ where: { name: d.returnLocation, active: true } }),
  ]);
  if (!pickupLoc || !returnLoc) {
    return { ok: false, error: "Location not found." };
  }

  const pricing = await computePricing({
    vehicle: { dailyRate: category.defaultDailyRate, oneWayEligible: true },
    pickupDate: pickupAt,
    returnDate: returnAt,
    pickupLocationId: pickupLoc.id,
    returnLocationId: returnLoc.id,
    pickupLocationName: pickupLoc.name,
    returnLocationName: returnLoc.name,
    insuranceTierId: null,
    extras: [],
    promoCode: null,
    customerId: null,
    hasSecondDriver: false,
    now: new Date(),
  });

  const days = computeDays(pickupAt, returnAt);
  const validityDays = await getQuoteValidityDays();
  const expiresAt = new Date(Date.now() + validityDays * 86_400_000);

  const reference = makeReference();
  const accessToken = randomBytes(24).toString("base64url");

  const quote = await prisma.quote.create({
    data: {
      reference,
      accessToken,
      fullName: d.fullName,
      email: d.email,
      phone: d.phone,
      pickupLocationName: d.pickupLocation,
      returnLocationName: d.returnLocation,
      pickupDate: pickupAt,
      pickupTime: d.pickupTime,
      returnDate: returnAt,
      returnTime: d.returnTime,
      categorySlug: d.categorySlug,
      days,
      baseAmount: pricing.baseAmount,
      discountLabel: pricing.appliedDiscountLabel,
      discountAmount: pricing.appliedDiscountAmount,
      gstAmount: pricing.gstAmount,
      totalAmount: pricing.total,
      expiresAt,
      status: "Sent",
    },
  });

  // Generate PDF + email
  try {
    const { generateQuotePdf } = await import("@/lib/pdf/generate-quote-pdf");
    const { sendQuoteEmail } = await import("@/lib/email/send-quote-email");

    const businessSetting = await prisma.setting.findUnique({ where: { key: "business" } });
    const businessData = (businessSetting?.valueJson ?? {}) as {
      name?: string;
      gstNumber?: string;
      email?: string;
      phone?: string;
    };

    const pdfBuffer = await generateQuotePdf({
      reference,
      fullName: d.fullName,
      email: d.email,
      phone: d.phone,
      pickupLocationName: d.pickupLocation,
      returnLocationName: d.returnLocation,
      pickupDateLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "long" }).format(pickupAt),
      pickupTimeLabel: d.pickupTime,
      returnDateLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "long" }).format(returnAt),
      returnTimeLabel: d.returnTime,
      categoryName: category.name,
      days,
      baseAmount: pricing.baseAmount,
      discountLabel: pricing.appliedDiscountLabel,
      discountAmount: pricing.appliedDiscountAmount,
      gstAmount: pricing.gstAmount,
      totalAmount: pricing.total,
      expiresAtLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "long" }).format(expiresAt),
      issuedAtLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "long" }).format(new Date()),
      business: {
        name: businessData.name ?? "FernDrive Limited",
        gstNumber: businessData.gstNumber ?? null,
        email: businessData.email ?? "hello@ferndrive.co.nz",
        phone: businessData.phone ?? "09 555 0100",
        address: "Auckland & Hamilton",
      },
    });

    await sendQuoteEmail({
      fullName: d.fullName,
      email: d.email,
      reference,
      categoryName: category.name,
      days,
      totalLabel: `$${(pricing.total / 100).toFixed(2)} NZD`,
      expiresAtLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium" }).format(expiresAt),
      quoteId: quote.id,
      accessToken,
      pdfBuffer,
    });
  } catch (e) {
    console.error("[quote] PDF/email failed:", e);
    // Quote is saved; user can still access PDF from URL. Don't block.
  }

  redirect(`/quote?ref=${reference}&sent=1`);
}
