"use server";

import { ensurePromoRedemption } from "@/lib/promo-redemption";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess, newAccessToken } from "@/lib/booking-access";
import { computePricing, computeDays } from "@/lib/pricing";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { getStripe } from "@/lib/stripe";
import { getBookingHoldMinutes, getBookingResumeHours, getMaxBookingWindowDays, getMinDriverAge, getCancellationPolicy, getCancellationRefundSettings } from "@/lib/settings";
import { getResend, FROM_EMAIL } from "@/lib/email/resend";
import { formatNZD } from "@/lib/format";
import { z } from "zod";
import { getGracePeriodMinutes } from "@/lib/settings";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

function makeReference(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "FD";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export async function createDraftBooking(input: {
  categoryId?: string;
  vehicleId?: string;
  pickupLocationName: string;
  returnLocationName: string;
  pickupDate: string;
  pickupTime: string;
  returnDate: string;
  returnTime: string;
}): Promise<{ ok: true; id: string; accessToken: string } | { ok: false; error: string }> {
  let categoryId = input.categoryId?.trim() || "";
  let vehicleId: string | null = null;
  let vehicleDailyRate: number | null = null;
  let vehicleOneWay: boolean | null = null;

  if (input.vehicleId) {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: input.vehicleId },
      include: { category: true },
    });
    if (!vehicle) return { ok: false, error: "Vehicle not found." };
    if (vehicle.archived || vehicle.status !== "Available") {
      return { ok: false, error: "Vehicle not available." };
    }
    categoryId = categoryId || vehicle.categoryId;
    vehicleId = vehicle.id;
    vehicleOneWay = vehicle.oneWayEligible;
  }

  if (!categoryId) return { ok: false, error: "Category not found." };

  const category = await prisma.vehicleCategory.findUnique({
    where: { id: categoryId },
  });
  if (!category || !category.active) {
    return { ok: false, error: "Selected category is not currently active." };
  }

  const pickupLocation = await prisma.location.findFirst({
    where: { name: input.pickupLocationName, active: true },
  });
  const returnLocation = await prisma.location.findFirst({
    where: { name: input.returnLocationName, active: true },
  });
  if (!pickupLocation || !returnLocation) {
    return { ok: false, error: "Location not found." };
  }

  const pickupAt = nzDateTimeToUtc(input.pickupDate, input.pickupTime);
  const returnAt = nzDateTimeToUtc(input.returnDate, input.returnTime);
  if (returnAt <= pickupAt) {
    return { ok: false, error: "Return must be after pickup." };
  }

  const now = new Date();
  const minPickup = new Date(now.getTime() + 15 * 60_000);
  if (pickupAt < minPickup) {
    return {
      ok: false,
      error: "Pickup must be at least 15 minutes in the future (New Zealand time).",
    };
  }

  const maxWindowDays = await getMaxBookingWindowDays();
  const maxPickup = new Date(now.getTime() + maxWindowDays * 86_400_000);
  if (pickupAt > maxPickup) {
    return {
      ok: false,
      error: `Bookings can only be made up to ${maxWindowDays} days ahead.`,
    };
  }

  const popularTier = await prisma.insuranceTier.findFirst({
    where: { popular: true, active: true },
  });

  const dailyRate = category.defaultDailyRate;
  const oneWayEligible = vehicleOneWay ?? category.oneWayEligible;

  const pricing = await computePricing({
    vehicle: {
      dailyRate,
      oneWayEligible,
      categorySlug: category.slug,
    },
    pickupDate: pickupAt,
    returnDate: returnAt,
    pickupLocationId: pickupLocation.id,
    returnLocationId: returnLocation.id,
    pickupLocationName: pickupLocation.name,
    returnLocationName: returnLocation.name,
    insuranceTierId: popularTier?.id ?? null,
    extras: [],
    promoCode: null,
    customerId: null,
    hasSecondDriver: false,
    now,
  });

  const [holdMinutes, resumeHours] = await Promise.all([
    getBookingHoldMinutes(),
    getBookingResumeHours(),
  ]);

  const accessToken = newAccessToken();
  const reference = makeReference();

  const booking = await prisma.booking.create({
    data: {
      reference,
      vehicleId,
      categoryId: category.id,
      pickupLocationId: pickupLocation.id,
      returnLocationId: returnLocation.id,
      pickupDate: pickupAt,
      pickupTime: input.pickupTime,
      returnDate: returnAt,
      returnTime: input.returnTime,
      status: "Draft",
      source: "Web",
      baseAmount: pricing.baseAmount,
      lengthDiscount: pricing.lengthDiscount,
      promoDiscount: 0,
      extrasAmount: 0,
      insuranceTierId: popularTier?.id ?? null,
      insuranceAmount: pricing.insuranceAmount,
      oneWayFee: pricing.oneWayFee,
      gstAmount: pricing.gstAmount,
      totalAmount: pricing.total,
      expiresAt: new Date(now.getTime() + holdMinutes * 60_000),
      accessToken,
      accessTokenExpiresAt: new Date(now.getTime() + resumeHours * 3_600_000),
    },
  });

  return { ok: true, id: booking.id, accessToken };
}

async function reloadWithPricing(bookingId: string, overrides?: {
  extras?: { extraId: string; quantity: number }[];
  insuranceTierId?: string | null;
  promoCode?: string | null;
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: { include: { category: true } },
      category: true,
      pickupLocation: true,
      returnLocation: true,
    },
  });
  if (!booking || (!booking.vehicle && !booking.category)) return null;

  const currentExtras = overrides?.extras ?? (
    await prisma.bookingItem.findMany({ where: { bookingId: booking.id } })
  ).map((b) => ({ extraId: b.extraId, quantity: b.quantity }));

  const insuranceTierId = overrides?.insuranceTierId !== undefined
    ? overrides.insuranceTierId
    : booking.insuranceTierId;

  // Resolve which promo code to use:
  //   overrides.promoCode === undefined  → use stored (preserve across edits)
  //   overrides.promoCode === null       → explicitly clear
  //   overrides.promoCode === "CODE"     → use this code (validatePromo path)
  const effectivePromoCode =
    overrides?.promoCode !== undefined
      ? overrides.promoCode
      : booking.promoCode;

  const pricing = await computePricing({
    vehicle: {
      dailyRate: booking.category?.defaultDailyRate ?? booking.vehicle!.category.defaultDailyRate,
      oneWayEligible: booking.vehicle?.oneWayEligible ?? booking.category!.oneWayEligible,
      categorySlug: booking.vehicle?.category.slug ?? booking.category!.slug,
    },
    pickupDate: booking.pickupDate,
    returnDate: booking.returnDate,
    pickupLocationId: booking.pickupLocationId,
    returnLocationId: booking.returnLocationId,
    pickupLocationName: booking.pickupLocation?.name ?? "",
    returnLocationName: booking.returnLocation?.name ?? "",
    insuranceTierId,
    extras: currentExtras,
    promoCode: effectivePromoCode,
    customerId: booking.customerId,
    hasSecondDriver: Boolean(booking.hasSecondDriver || (Array.isArray((booking as any).additionalDriversJson) && (booking as any).additionalDriversJson.length > 0)),
    additionalDriverCount: (() => {
      const raw = booking.driver2Json as Record<string, unknown> | null;
      if (raw && Array.isArray(raw._extraDrivers)) {
        return Math.max(booking.hasSecondDriver ? 1 : 0, raw._extraDrivers.length);
      }
      if (raw && typeof raw._driverCount === "number" && Number.isFinite(raw._driverCount)) {
        return Math.max(0, Math.min(5, Math.round(raw._driverCount)));
      }
      return booking.hasSecondDriver ? 1 : 0;
    })(),
    now: new Date(),
  });

  return { booking, pricing, currentExtras, insuranceTierId };
}


export async function updateExtras(
  bookingId: string,
  rawSelected: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  const parsed = z
    .array(z.object({ extraId: z.string().min(1), quantity: z.number().int().min(1).max(10) }))
    .safeParse(rawSelected);
  if (!parsed.success) {
    return { ok: false, error: "Invalid extras selection." };
  }
  const selected = parsed.data;

  const ad = await prisma.extra.findFirst({
    where: { name: "Additional driver", active: true },
  });
  const filtered = ad ? selected.filter((s) => s.extraId !== ad.id) : selected;

  const extraRows = await prisma.extra.findMany({
    where: { id: { in: filtered.map((s) => s.extraId) }, active: true },
  });
  const extraMap = new Map(extraRows.map((e) => [e.id, e]));

  const graceMinutes = await getGracePeriodMinutes();
  const days = computeDays(access.pickupDate, access.returnDate, graceMinutes);

  type ItemData = {
    bookingId: string;
    extraId: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  };
  const items: ItemData[] = [];
  for (const s of filtered) {
    const e = extraMap.get(s.extraId);
    if (!e) continue;
    const unit = e.flatPrice ?? (e.pricePerDay ?? 0) * days;
    const total = unit * s.quantity;
    items.push({
      bookingId,
      extraId: e.id,
      quantity: s.quantity,
      unitPrice: unit,
      totalPrice: total,
    });
  }

  const r = await reloadWithPricing(bookingId, { extras: filtered });
  if (!r) return { ok: false, error: "Booking not found." };

  await prisma.$transaction([
    prisma.bookingItem.deleteMany({
      where: {
        bookingId,
        ...(ad ? { extraId: { not: ad.id } } : {}),
      },
    }),
    ...(items.length > 0 ? [prisma.bookingItem.createMany({ data: items })] : []),
    prisma.booking.update({
      where: { id: bookingId },
      data: {
        extrasAmount: r.pricing.extrasAmount,
        gstAmount: r.pricing.gstAmount,
        outOfHoursFee: r.pricing.outOfHoursFee,
        totalAmount: r.pricing.total,
        acceptedTermsAt: null,
        acceptedCancellationAt: null,
      },
    }),
  ]);

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

export async function updateInsurance(
  bookingId: string,
  tierId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  const r = await reloadWithPricing(bookingId, { insuranceTierId: tierId });
  if (!r) return { ok: false, error: "Booking not found." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      insuranceTierId: tierId,
      insuranceAmount: r.pricing.insuranceAmount,
      gstAmount: r.pricing.gstAmount,
      outOfHoursFee: r.pricing.outOfHoursFee,
      totalAmount: r.pricing.total,
      acceptedTermsAt: null,
      acceptedCancellationAt: null,
    },
  });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

export type PromoResult =
  | {
      ok: true;
      total: number;
      promoWon: boolean;
      appliedLabel: string | null;
      appliedAmount: number;
      promoAmount: number;
      winnerLabel: string | null;
    }
  | { ok: false; error: string };

export async function validatePromo(bookingId: string, code: string): Promise<PromoResult> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  const trimmed = code.trim().toUpperCase();
  if (!trimmed) return { ok: false, error: "Enter a promo code." };

  const r = await reloadWithPricing(bookingId, { promoCode: trimmed });
  if (!r) return { ok: false, error: "Booking not found." };

  if (!r.pricing.promoValid) {
    return { ok: false, error: r.pricing.promoError ?? "Invalid promo code." };
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      promoCode: trimmed,
      promoDiscount: r.pricing.promoDiscount,
      appliedDiscountKind: r.pricing.appliedDiscountKind,
      appliedDiscountLabel: r.pricing.appliedDiscountLabel,
      appliedDiscountAmount: r.pricing.appliedDiscountAmount,
      gstAmount: r.pricing.gstAmount,
      totalAmount: r.pricing.total,
      acceptedTermsAt: null,
      acceptedCancellationAt: null,
    },
  });


  const promoWon = r.pricing.appliedDiscountKind === "Promo";
  const promo = r.pricing.candidateDiscounts.find((c) => c.kind === "Promo");
  const winner = r.pricing.candidateDiscounts.find((c) => c.kind === r.pricing.appliedDiscountKind);

  return {
    ok: true,
    total: r.pricing.total,
    promoWon,
    appliedLabel: r.pricing.appliedDiscountLabel,
    appliedAmount: r.pricing.appliedDiscountAmount,
    promoAmount: promo?.amount ?? 0,
    winnerLabel: winner?.label ?? null,
  };
}

export async function clearPromo(bookingId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  const r = await reloadWithPricing(bookingId, { promoCode: null });
  if (!r) return { ok: false, error: "Booking not found." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      promoCode: null,
      promoDiscount: 0,
      appliedDiscountKind: r.pricing.appliedDiscountKind,
      appliedDiscountLabel: r.pricing.appliedDiscountLabel,
      appliedDiscountAmount: r.pricing.appliedDiscountAmount,
      gstAmount: r.pricing.gstAmount,
      totalAmount: r.pricing.total,
      acceptedTermsAt: null,
      acceptedCancellationAt: null,
    },
  });


  return { ok: true };
}

export async function updateDriverDetails(
  bookingId: string,
  driverInput: unknown,
  driver2Input?: unknown,
  smsOptIn: boolean = false,
  additionalDriversInput?: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  const minAge = await getMinDriverAge();
  const { makeDriverSchema } = await import("@/lib/validations/booking");
  const schema = makeDriverSchema(minAge);
  const parsed = schema.safeParse(driverInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  let d2: unknown = null;
  if (driver2Input) {
    const parsed2 = schema.safeParse(driver2Input);
    if (!parsed2.success) {
      return { ok: false, error: parsed2.error.issues.map((i) => i.message).join(". ") };
    }
    d2 = parsed2.data;
  }

  const parsedExtraDrivers = z
    .array(schema)
    .max(5)
    .optional()
    .safeParse(additionalDriversInput);
  if (!parsedExtraDrivers.success) {
    return { ok: false, error: "Invalid additional driver details." };
  }
  const extraDrivers = parsedExtraDrivers.data ?? [];
  const primaryExtraDriver = d2 ?? extraDrivers[0] ?? null;
  const totalAdditionalDrivers = (d2 ? 1 : 0) + (d2 ? extraDrivers.length : extraDrivers.length);

  // If a signed-in user is making this booking, ALWAYS link to their
  // customer record - the driver-form email is used for confirmation
  // emails (guestEmail), but the booking is theirs.
  let customerId = access.customerId;
  if (!customerId) {
    let authUserId: string | null = null;
    try {
      const { getCurrentUser } = await import("@/lib/auth/customer");
      const currentUser = await getCurrentUser();
      if (currentUser?.id) {
        authUserId = currentUser.id;
      }
    } catch {
      // ignore - guest path
    }

    if (authUserId) {
      const existingLinked = await prisma.customer.findUnique({
        where: { userId: authUserId },
      });
      if (existingLinked) {
        customerId = existingLinked.id;
      } else {
        try {
          const created = await prisma.customer.create({
            data: {
              userId: authUserId,
              firstName: d.firstName,
              lastName: d.lastName,
              phone: d.phone,
              dob: d.dob ? new Date(d.dob) : null,
              licenceNumber: d.licenceNumber,
              licenceCountry: d.licenceCountry || "NZ",
              licenceClass: d.licenceClass || null,
              licenceExpiry: d.licenceExpiry ? new Date(d.licenceExpiry) : null,
              address1: d.address1 || null,
              address2: d.address2 || null,
              city: d.city || null,
              postcode: d.postcode || null,
              country: d.country || "NZ",
            },
          });
          customerId = created.id;
        } catch (e) {
          // Race with ensureCustomerRecord or a second tab - the unique
          // constraint on userId is our friend. Re-fetch.
          if (e instanceof Error && e.message.includes("Customer_userId_key")) {
            const refetched = await prisma.customer.findUnique({
              where: { userId: authUserId },
            });
            if (!refetched) throw e;
            customerId = refetched.id;
          } else {
            throw e;
          }
        }
      }
    } else {
      // Guest checkout path - unchanged
      const existing = await prisma.customer.findFirst({ where: { phone: d.phone } });
      if (existing) {
        customerId = existing.id;
      } else {
        const c = await prisma.customer.create({
          data: {
            firstName: d.firstName,
            lastName: d.lastName,
            phone: d.phone,
            dob: d.dob ? new Date(d.dob) : null,
            licenceNumber: d.licenceNumber,
            licenceCountry: d.licenceCountry || "NZ",
            licenceClass: d.licenceClass || null,
            licenceExpiry: d.licenceExpiry ? new Date(d.licenceExpiry) : null,
            address1: d.address1 || null,
            address2: d.address2 || null,
            city: d.city || null,
            postcode: d.postcode || null,
            country: d.country || "NZ",
          },
        });
        customerId = c.id;
      }
    }
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      customerId,
      guestName: `${d.firstName} ${d.lastName}`,
      guestEmail: d.email,
      guestPhone: d.phone,
      driverJson: Object.fromEntries(
        Object.entries(d).filter(([_, v]) => v !== ""),
      ) as any,
      driver2Json:
        totalAdditionalDrivers > 0
          ? ({
              ...(primaryExtraDriver
                ? Object.fromEntries(
                    Object.entries(primaryExtraDriver as Record<string, string>).filter(
                      ([_, v]) => v !== "",
                    ),
                  )
                : {}),
              _driverCount: totalAdditionalDrivers,
              _extraDrivers: (d2 ? [d2, ...extraDrivers] : extraDrivers).map((drv) =>
                Object.fromEntries(
                  Object.entries(drv as Record<string, string>).filter(([_, v]) => v !== ""),
                ),
              ),
            } as any)
          : null,
      hasSecondDriver: totalAdditionalDrivers > 0,
      smsOptIn,
    },
  });

  // Recalculate pricing with the updated items list
  const r = await reloadWithPricing(bookingId);
  if (r) {
    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        extrasAmount: r.pricing.extrasAmount,
        gstAmount: r.pricing.gstAmount,
        outOfHoursFee: r.pricing.outOfHoursFee,
        totalAmount: r.pricing.total,
      },
    });
  }

  return { ok: true };
}

import type { PaymentMode } from "@/lib/booking-types";

export async function createOrRetrievePaymentIntent(
  bookingId: string,
  mode: PaymentMode = "full",
): Promise<{ ok: true; clientSecret: string; publishableKey: string } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };
  if (access.totalAmount <= 0) return { ok: false, error: "Invalid booking amount." };

  // Compute target charge based on mode
  let targetAmount = access.totalAmount;
  if (mode === "deposit") {
    const { getReservationSettings } = await import("@/lib/settings");
    const { depositPercent } = await getReservationSettings();
    if (depositPercent <= 0 || depositPercent >= 100) {
      return {
        ok: false,
        error: "Deposit option is not configured. Please choose pay in full or reserve.",
      };
    }
    targetAmount = Math.round((access.totalAmount * depositPercent) / 100);
    if (targetAmount <= 0) {
      return { ok: false, error: "Deposit amount is invalid. Please contact us." };
    }
  }

  let stripe: ReturnType<typeof getStripe>;
  try {
    stripe = getStripe();
  } catch (e) {
    console.error("[createOrRetrievePaymentIntent] Stripe init failed:", e);
    return {
      ok: false,
      error: "Online card payments are temporarily unavailable. Please choose Reserve Now or contact hello@rentzi.co.nz.",
    };
  }

  // Re-check availability - must use the SAME filter as the availability
  // engine, otherwise expired drafts falsely block payment.
  if (access.vehicleId) {
    const { findBookingConflict } = await import("@/lib/booking-conflicts");
    const conflict = access.vehicleId
    ? await findBookingConflict({
        vehicleId: access.vehicleId,
        pickupAt: access.pickupDate,
        returnAt: access.returnDate,
        excludeBookingId: bookingId,
      })
    : null;
    if (conflict && !conflict.isExpiredDraft) {
      // Check if this is the customer's own booking
      const conflictingBooking = await prisma.booking.findFirst({
        where: { reference: conflict.reference },
        select: { guestEmail: true, vehicleId: true },
      });
      const isOwnBooking = conflictingBooking?.guestEmail === access.guestEmail;
      const isSameVehicle = conflictingBooking?.vehicleId === access.vehicleId;

      if (isOwnBooking && isSameVehicle) {
        return {
          ok: false,
          error:
            `You already have booking ${conflict.reference} on this vehicle for overlapping dates. ` +
            `Please choose different dates, or book a different vehicle.`,
        };
      }

      return {
        ok: false,
        error:
          "This vehicle is already booked for overlapping dates. " +
          "Please choose different dates or a different vehicle.",
      };
    }
    // Expired draft - safe to proceed (the customer's own new draft is what matters)
  }

  // Reuse existing PI only if still open AND amount matches AND mode matches
  if (access.paymentIntentId) {
    try {
      const existing = await stripe.paymentIntents.retrieve(access.paymentIntentId);
      const existingMode = existing.metadata?.paymentMode ?? "full";

      // Already charged for a different amount → user edited booking after paying.
      if (existing.status === "succeeded" && existing.amount !== targetAmount) {
        return {
          ok: false,
          error:
            "A payment was already made for a different amount. " +
            "Please contact us at hello@rentzi.co.nz so we can sort it out.",
        };
      }

      // Still reusable? Amount matches AND mode matches
      if (
        existing.status !== "canceled" &&
        existing.status !== "succeeded" &&
        existing.amount === targetAmount &&
        existingMode === mode &&
        existing.client_secret
      ) {
        return {
          ok: true,
          clientSecret: existing.client_secret,
          publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
        };
      }

      // Cancel old PI before creating a new one - prevents duplicate charges
      if (existing.status !== "canceled" && existing.status !== "succeeded") {
        await stripe.paymentIntents.cancel(existing.id);
      }
    } catch (e) {
      console.error("[createOrRetrievePaymentIntent] retrieve/cancel failed:", e);
    }
  }

  let pi: Awaited<ReturnType<typeof stripe.paymentIntents.create>>;
  try {
    pi = await stripe.paymentIntents.create(
      {
        amount: targetAmount,
        currency: "nzd",
        automatic_payment_methods: { enabled: true },
        metadata: {
          bookingId: access.id,
          reference: access.reference,
          paymentMode: mode,
        },
        description: `Rentzi booking ${access.reference}${mode === "deposit" ? " (deposit)" : ""}`,
        receipt_email: access.guestEmail ?? undefined,
      },
      { idempotencyKey: `pi_${access.id}_${mode}_${targetAmount}` }
    );
  } catch (e) {
    console.error("[createOrRetrievePaymentIntent] paymentIntents.create failed:", e);
    return {
      ok: false,
      error:
        e instanceof Error && e.message
          ? `Payment setup failed: ${e.message}`
          : "Unable to initialize payment. Please try again or contact hello@rentzi.co.nz.",
    };
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      paymentIntentId: pi.id,
      // Refresh the hold on PI creation - customer is active, keep vehicle held
      expiresAt: new Date(Date.now() + (await getBookingHoldMinutes()) * 60_000),
    },
  });

  return {
    ok: true,
    clientSecret: pi.client_secret!,
    publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
  };
}

export async function acceptTermsAndProceed(
  bookingId: string,
  consent: { acceptTerms: boolean; acceptCancellation: boolean; notes?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!consent.acceptTerms || !consent.acceptCancellation) {
    return {
      ok: false,
      error: "You must accept the rental terms and cancellation policy.",
    };
  }

  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  if (access.status === "Cancelled") {
    return { ok: false, error: "This booking is cancelled." };
  }
  if (access.status !== "Draft" && access.status !== "Reserved") {
    return { ok: false, error: "This booking is no longer modifiable." };
  }

  const { headers } = await import("next/headers");
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const ua = h.get("user-agent") ?? null;

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      acceptedTermsAt: new Date(),
      acceptedCancellationAt: new Date(),
      acceptanceIp: ip,
      acceptanceUserAgent: ua,
      customerNotes: consent.notes || null,
    },
  });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

export async function finalizeBooking(
  bookingId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };
  if (!access.paymentIntentId) return { ok: false, error: "No payment in progress." };

  // Consent must have been recorded at step 5
  if (!access.acceptedTermsAt || !access.acceptedCancellationAt) {
    return {
      ok: false,
      error: "Rental terms and cancellation policy must be accepted before payment.",
    };
  }

  if (access.totalAmount <= 0 || access.totalAmount > 10_000_000) {
    return { ok: false, error: "Booking total is invalid. Please restart the booking." };
  }

  const stripe = getStripe();
  const pi = await stripe.paymentIntents.retrieve(access.paymentIntentId);
  if (pi.status !== "succeeded") {
    return { ok: false, error: `Payment not completed (${pi.status}).` };
  }
  // PI amount may be less than total if customer paid deposit. Accept either
  // full or deposit; anything else is a mismatch.
  const isFullPayment = pi.amount === access.totalAmount;
  const isDepositPayment = pi.amount > 0 && pi.amount < access.totalAmount;
  if (!isFullPayment && !isDepositPayment) {
    return {
      ok: false,
      error: "Payment amount doesn't match the booking. Please contact us at hello@rentzi.co.nz.",
    };
  }
  const paymentMode = pi.metadata?.paymentMode ?? (isFullPayment ? "full" : "deposit");
  const expectedAmount = paymentMode === "deposit" ? null : access.totalAmount;
  if (expectedAmount !== null && pi.amount !== expectedAmount) {
    return {
      ok: false,
      error: "Payment amount doesn't match the expected amount. Please try again or contact us.",
    };
  }

  if (access.status === "Cancelled") {
    return { ok: false, error: "This booking was cancelled. Please start a new booking." };
  }

  if (access.status === "Confirmed") {
    await ensurePromoRedemption(access);
    return { ok: true };
  }

  // Buffer-aware conflict re-check inside transaction
  const { getBookingBufferMinutes } = await import("@/lib/settings");
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(access.pickupDate.getTime() - bufferMs);
  const expandedReturn = new Date(access.returnDate.getTime() + bufferMs);

  const { getReservationSettings } = await import("@/lib/settings");
  const { strictReservationMode } = await getReservationSettings();

  type TxResult =
    | { conflict: false }
    | { conflict: true; kind: "booking"; reference: string }
    | { conflict: true; kind: "promo"; message: string };

  let txResult: TxResult = { conflict: false };
  if (access.promoCode && access.appliedDiscountKind === "Promo") {
    const { lockPromoCodeByCode, checkPromoLimit } = await import("@/lib/booking-promo-race");
    const lockedPromo = await lockPromoCodeByCode(prisma, access.promoCode);
    if (lockedPromo) {
      const promoConflict = await checkPromoLimit(prisma, lockedPromo, access.customerId);
      if (promoConflict) {
        txResult = { conflict: true, kind: "promo", message: promoConflict.message };
      }
    }
  }

  if (!txResult.conflict) {
    const targetBooking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: { totalAmount: true },
    });
    const isFull = targetBooking ? pi.amount >= targetBooking.totalAmount : true;
    try {
      await prisma.$transaction([
        prisma.payment.create({
          data: {
            bookingId,
            stripeIntentId: pi.id,
            amount: pi.amount,
            currency: pi.currency,
            status: "succeeded",
            method: pi.payment_method_types?.[0] ?? "card",
          },
        }),
        prisma.booking.update({
          where: { id: bookingId },
          data: {
            status: "Confirmed",
            paidAmount: pi.amount,
            paymentStatus: isFull ? "paid_full" : "deposit_paid",
            depositPaidAmount: isFull ? 0 : pi.amount,
            expiresAt: null,
            accessTokenExpiresAt: null,
          },
        }),
      ]);
    } catch (err) {
      const code = err && typeof err === "object" && "code" in err ? err.code : undefined;
      const msg = err instanceof Error ? err.message : String(err);
      if (code !== "P2002" && !/UNIQUE constraint failed/i.test(msg)) {
        throw err;
      }
      const existingPayment = await prisma.payment.findUnique({
        where: { stripeIntentId: pi.id },
      });
      if (!existingPayment) {
        throw err;
      }
      await prisma.booking.updateMany({
        where: { id: bookingId, status: { not: "Cancelled" } },
        data: {
          status: "Confirmed",
          paidAmount: existingPayment.amount,
          paymentStatus: isFull ? "paid_full" : "deposit_paid",
          depositPaidAmount: isFull ? 0 : existingPayment.amount,
          expiresAt: null,
          accessTokenExpiresAt: null,
        },
      });
    }
  }

  if (txResult.conflict) {
    // Promo race lost - refund + cancel + notify
    const { handlePromoRaceRefund } = await import("@/lib/booking-promo-race");
    await handlePromoRaceRefund({
      bookingId,
      reference: access.reference,
      piId: pi.id,
      piAmount: pi.amount,
      piCurrency: pi.currency,
      paymentMethod: pi.payment_method_types?.[0] ?? "card",
      reason: txResult.message,
    });
    return {
      ok: false,
      error: `${txResult.message} Your payment has been refunded in full - please try booking again without a promo code.`,
    };
  }

  // Record promo usage (idempotent - safe if webhook already created it)
  await ensurePromoRedemption(access);

  // Owner/staff notifications
  const staff = await prisma.profile.findMany({
    where: { role: { in: ["super_admin", "manager", "staff"] } },
    select: { id: true },
  });
  if (staff.length > 0) {
    const link = `/admin/bookings/${bookingId}`;
    const existing = await prisma.notification.count({ where: { link } });
    if (existing === 0) {
      await prisma.notification.createMany({
        data: staff.map((s) => ({
          userId: s.id,
          type: "booking_confirmed",
          title: `New booking ${access.reference}`,
          body: `${access.guestName ?? "Guest"} - $${(pi.amount / 100).toFixed(2)} NZD`,
          link,
        })),
      });
    }
  }

  try {
    const { sendBookingConfirmationEmail } = await import("@/lib/email/send-booking-confirmation");
    const full = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: { include: { category: true, location: true } },
        category: true,
        pickupLocation: true,
        returnLocation: true,
      },
    });
    if (full) {
      await sendBookingConfirmationEmail({
        booking: full,
        vehicle: full.vehicle,
        category: full.category,
        pickupLocation: full.pickupLocation,
        returnLocation: full.returnLocation,
      });
    }
  } catch (e) {
    console.error("[finalizeBooking] Confirmation email failed:", e);
  }

  return { ok: true };
}


export async function updateBookingRentalDetails(
  bookingId: string,
  input: {
    pickupLocationName: string;
    returnLocationName: string;
    pickupDate: string;
    pickupTime: string;
    returnDate: string;
    returnTime: string;
  },
): Promise<{ ok: true; total: number } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  const schema = z.object({
    pickupLocationName: z.enum(["Auckland", "Hamilton"]),
    returnLocationName: z.enum(["Auckland", "Hamilton"]),
    pickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid pickup date."),
    pickupTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid pickup time."),
    returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid return date."),
    returnTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid return time."),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid rental details." };
  }
  const d = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { vehicle: true, category: true },
  });
  if (!booking || (!booking.vehicle && !booking.category)) {
    return { ok: false, error: "Booking not found." };
  }

  const pickupAt = nzDateTimeToUtc(d.pickupDate, d.pickupTime);
  const returnAt = nzDateTimeToUtc(d.returnDate, d.returnTime);
  const now = new Date();

  if (pickupAt < new Date(now.getTime() + 15 * 60_000)) {
    return { ok: false, error: "Pickup must be at least 15 minutes in the future." };
  }
  if (returnAt <= pickupAt) {
    return { ok: false, error: "Return must be after pickup." };
  }

  const [maxWindowDays, pickupLocation, returnLocation] = await Promise.all([
    getMaxBookingWindowDays(),
    prisma.location.findFirst({ where: { name: d.pickupLocationName, active: true } }),
    prisma.location.findFirst({ where: { name: d.returnLocationName, active: true } }),
  ]);
  const maxPickup = new Date(now.getTime() + maxWindowDays * 86_400_000);
  if (pickupAt > maxPickup) {
    return {
      ok: false,
      error: `Bookings can only be made up to ${maxWindowDays} days ahead.`,
    };
  }
  if (!pickupLocation || !returnLocation) {
    return { ok: false, error: "Selected location is unavailable." };
  }

  // Check conflicts for this vehicle excluding the current booking draft
  const { findBookingConflict } = await import("@/lib/booking-conflicts");
  if (booking.vehicleId && booking.vehicle) {
    const conflict = await findBookingConflict({
      vehicleId: booking.vehicleId,
      pickupAt,
      returnAt,
      excludeBookingId: bookingId,
    });
    if (conflict && !conflict.isExpiredDraft) {
      return {
        ok: false,
        error: `${booking.vehicle.make} ${booking.vehicle.model} is already booked during those dates/times. Please choose different dates or times.`,
      };
    }
  }

  const prevState = {
    pickupLocationId: booking.pickupLocationId,
    returnLocationId: booking.returnLocationId,
    pickupDate: booking.pickupDate,
    returnDate: booking.returnDate,
    pickupTime: booking.pickupTime,
    returnTime: booking.returnTime,
  };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      pickupLocationId: pickupLocation.id,
      returnLocationId: returnLocation.id,
      pickupDate: pickupAt,
      returnDate: returnAt,
      pickupTime: d.pickupTime,
      returnTime: d.returnTime,
    },
  });

  const r = await reloadWithPricing(bookingId);
  if (!r) {
    await prisma.booking.update({ where: { id: bookingId }, data: prevState });
    return { ok: false, error: "Could not recalculate pricing for the selected dates." };
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      baseAmount: r.pricing.baseAmount,
      appliedDiscountLabel: r.pricing.appliedDiscountLabel,
      appliedDiscountAmount: r.pricing.appliedDiscountAmount,
      insuranceAmount: r.pricing.insuranceAmount,
      extrasAmount: r.pricing.extrasAmount,
      gstAmount: r.pricing.gstAmount,
      outOfHoursFee: r.pricing.outOfHoursFee,
      oneWayFee: r.pricing.oneWayFee,
      totalAmount: r.pricing.total,
      acceptedTermsAt: null,
      acceptedCancellationAt: null,
    },
  });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true, total: r.pricing.total };
}

export async function updateReturnLocation(
  bookingId: string,
  isOneWay: boolean,
): Promise<{ ok: true; total: number } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { vehicle: true, category: true, pickupLocation: true, returnLocation: true },
  });
  if (!booking || (!booking.vehicle && !booking.category)) {
    return { ok: false, error: "Booking not found." };
  }
  const oneWayAllowed = booking.vehicle?.oneWayEligible ?? booking.category?.oneWayEligible ?? false;
  if (!oneWayAllowed && isOneWay) {
    return { ok: false, error: "This vehicle is not eligible for one-way rental." };
  }

  let newReturnLocationId = booking.pickupLocationId;

  if (isOneWay) {
    const otherLocation = await prisma.location.findFirst({
      where: {
        active: true,
        id: { not: booking.pickupLocationId },
      },
    });
    if (!otherLocation) {
      return { ok: false, error: "No alternate location configured for one-way rentals." };
    }
    newReturnLocationId = otherLocation.id;
  }

  // Persist the location change first - reloadWithPricing reads
  // booking.returnLocationId to decide whether to apply the one-way fee.
  await prisma.booking.update({
    where: { id: bookingId },
    data: { returnLocationId: newReturnLocationId },
  });

  const r = await reloadWithPricing(bookingId);
  if (!r) return { ok: false, error: "Booking not found." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      extrasAmount: r.pricing.extrasAmount,
      gstAmount: r.pricing.gstAmount,
      outOfHoursFee: r.pricing.outOfHoursFee,
      oneWayFee: r.pricing.oneWayFee,
      totalAmount: r.pricing.total,
      acceptedTermsAt: null,
      acceptedCancellationAt: null,
    },
  });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true, total: r.pricing.total };
}


export async function updateBookingCategory(
  bookingId: string,
  newCategoryId: string,
): Promise<{ ok: true; total: number } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  if (access.status !== "Draft" && access.status !== "Reserved") {
    return { ok: false, error: "This booking can no longer be modified." };
  }

  const parsedId = z.string().min(1).max(120).safeParse(newCategoryId);
  if (!parsedId.success) {
    return { ok: false, error: "Select a valid vehicle category." };
  }

  const [booking, targetCategory] = await Promise.all([
    prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: true,
        category: true,
        pickupLocation: true,
        returnLocation: true,
      },
    }),
    prisma.vehicleCategory.findUnique({
      where: { id: parsedId.data },
    }),
  ]);

  if (!booking) return { ok: false, error: "Booking not found." };
  if (!targetCategory || !targetCategory.active) {
    return { ok: false, error: "Selected vehicle category is unavailable." };
  }

  const shouldUnassignVehicle =
    Boolean(booking.vehicleId) &&
    booking.vehicle?.categoryId !== undefined &&
    booking.vehicle.categoryId !== targetCategory.id;

  const isOneWay = booking.pickupLocationId !== booking.returnLocationId;
  const nextReturnLocationId =
    isOneWay && !targetCategory.oneWayEligible
      ? booking.pickupLocationId
      : booking.returnLocationId;

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      categoryId: targetCategory.id,
      ...(shouldUnassignVehicle ? { vehicleId: null } : {}),
      returnLocationId: nextReturnLocationId,
      acceptedTermsAt: null,
      acceptedCancellationAt: null,
    },
  });

  const r = await reloadWithPricing(bookingId);
  if (!r) return { ok: false, error: "Could not recalculate pricing for the new category." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      baseAmount: r.pricing.baseAmount,
      lengthDiscount: r.pricing.lengthDiscount,
      promoDiscount: r.pricing.promoDiscount,
      appliedDiscountKind: r.pricing.appliedDiscountKind,
      appliedDiscountLabel: r.pricing.appliedDiscountLabel,
      appliedDiscountAmount: r.pricing.appliedDiscountAmount,
      extrasAmount: r.pricing.extrasAmount,
      insuranceAmount: r.pricing.insuranceAmount,
      oneWayFee: r.pricing.oneWayFee,
      outOfHoursFee: r.pricing.outOfHoursFee,
      gstAmount: r.pricing.gstAmount,
      totalAmount: r.pricing.total,
    },
  });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true, total: r.pricing.total };
}


export async function setAdditionalDriverCount(
  bookingId: string,
  rawCount: number,
): Promise<{ ok: true; total: number } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };
  if (access.status !== "Draft" && access.status !== "Reserved") {
    return { ok: false, error: "This booking can no longer be modified." };
  }

  const parsed = z.number().int().min(0).max(5).safeParse(rawCount);
  if (!parsed.success) {
    return { ok: false, error: "Additional driver count must be between 0 and 5." };
  }
  const count = parsed.data;
  const existing = (access.driver2Json as Record<string, unknown> | null) ?? {};
  const existingList = Array.isArray(existing._extraDrivers) ? existing._extraDrivers : [];

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      hasSecondDriver: count > 0,
      driver2Json:
        count > 0
          ? ({
              ...existing,
              _driverCount: count,
              _extraDrivers: existingList.slice(0, count),
            } as any)
          : null,
    },
  });

  const r = await reloadWithPricing(bookingId);
  if (!r) return { ok: false, error: "Booking not found." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      extrasAmount: r.pricing.extrasAmount,
      gstAmount: r.pricing.gstAmount,
      outOfHoursFee: r.pricing.outOfHoursFee,
      totalAmount: r.pricing.total,
      acceptedTermsAt: null,
      acceptedCancellationAt: null,
    },
  });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true, total: r.pricing.total };
}

export async function setSecondDriver(
  bookingId: string,
  enabled: boolean,
): Promise<{ ok: true; total: number } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  // Update the flag
  await prisma.booking.update({
    where: { id: bookingId },
    data: { hasSecondDriver: enabled },
  });

  // Recalculate with the new flag
  const r = await reloadWithPricing(bookingId);
  if (!r) return { ok: false, error: "Booking not found." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      extrasAmount: r.pricing.extrasAmount,
      gstAmount: r.pricing.gstAmount,
      outOfHoursFee: r.pricing.outOfHoursFee,
      totalAmount: r.pricing.total,
      acceptedTermsAt: null,
      acceptedCancellationAt: null,
    },
  });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true, total: r.pricing.total };
}

export async function sendResumeLink(bookingId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };
  if (!access.guestEmail) return { ok: false, error: "Enter your email in the driver step first." };
  if (!access.accessToken) return { ok: false, error: "No resume token available." };

  const resumeUrl = `${APP_URL}/booking/resume/${access.accessToken}`;

  try {
    await getResend().emails.send({
      from: FROM_EMAIL,
      to: access.guestEmail,
      subject: `Resume your Rentzi booking (${access.reference})`,
      html: `<p>Pick up where you left off:</p><p><a href="${resumeUrl}">${resumeUrl}</a></p><p>Link expires in 24 hours.</p>`,
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Send failed." };
  }
}

export async function cancelBooking(
  bookingId: string,
  reason: string,
): Promise<
  | { ok: true; refundAmount: number; refundPercent: number }
  | { ok: false; error: string }
> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  if (access.status === "Cancelled") {
    return { ok: false, error: "This booking is already cancelled." };
  }
  if (access.status !== "Confirmed" && access.status !== "Reserved") {
    return { ok: false, error: `Cannot cancel a booking that is ${access.status}.` };
  }

  const hoursUntilPickup = (access.pickupDate.getTime() - Date.now()) / 3_600_000;
  if (hoursUntilPickup < 0) {
    return {
      ok: false,
      error: "Pickup time has already passed. Please contact us at hello@rentzi.co.nz.",
    };
  }

  const policy = await getCancellationPolicy();
  const sorted = [...policy.tiers].sort((a, b) => b.minHoursBefore - a.minHoursBefore);
  const matchedTier = sorted.find((t) => hoursUntilPickup >= t.minHoursBefore);
  const lowestTier = sorted[sorted.length - 1];
  const tier =
    matchedTier ??
    (lowestTier
      ? {
          minHoursBefore: 0,
          refundPercent: 0,
          label: `Under ${lowestTier.minHoursBefore}h before pickup`,
        }
      : {
          minHoursBefore: 0,
          refundPercent: 0,
          label: "Standard notice window",
        });

  const refundAmount = Math.round((access.paidAmount * tier.refundPercent) / 100);

  // Cancel any open Stripe PI if not yet paid
  if (access.paymentIntentId && access.paidAmount === 0) {
    try {
      const stripe = getStripe();
      await stripe.paymentIntents.cancel(access.paymentIntentId);
    } catch (e) {
      console.warn("[cancel] PI cancel failed (may already be canceled):", e);
    }
  }

  // Auto-refund behaviour depends on admin setting
  const refundSettings = await getCancellationRefundSettings();
  const isAutoRefund = refundSettings.autoRefundOnCustomerCancel;
  const refundStatus: "auto_processed" | "pending_review" =
    refundAmount > 0 && isAutoRefund ? "auto_processed" :
    refundAmount > 0 ? "pending_review" : "auto_processed";

  // Refund via Stripe only if auto-refund is ON
  let stripeRefundId: string | null = null;
  if (refundAmount > 0 && access.paymentIntentId && isAutoRefund) {
    try {
      const stripe = getStripe();
      const refund = await stripe.refunds.create({
        payment_intent: access.paymentIntentId,
        amount: refundAmount,
        reason: "requested_by_customer",
        metadata: { bookingId, reference: access.reference },
      });
      stripeRefundId = refund.id;
    } catch (e) {
      return {
        ok: false,
        error: `Refund failed: ${e instanceof Error ? e.message : "Unknown error"}. Contact us.`,
      };
    }
  }

  // Find the payment row for the Refund FK (if paid)
  const paymentRow = access.paymentIntentId
    ? await prisma.payment.findFirst({ where: { stripeIntentId: access.paymentIntentId } })
    : null;

  await prisma.$transaction([
    prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: "Cancelled",
        cancelledAt: new Date(),
        cancellationReason: reason || null,
      },
    }),
    ...(refundAmount > 0 && paymentRow && refundStatus === "auto_processed"
      ? [
          prisma.refund.create({
            data: {
              bookingId,
              paymentId: paymentRow.id,
              amount: refundAmount,
              reason: reason || `Cancelled - ${tier.label}`,
              stripeRefundId,
            },
          }),
        ]
      : []),
  ]);

  // Notify staff - refund pending review is a priority (bypasses quiet hours)
  if (refundStatus === "pending_review") {
    try {
      const { notifyStaff } = await import("@/lib/notifications");
      await notifyStaff({
        type: "refund_pending_review",
        title: `Refund pending: ${access.reference}`,
        body: `Customer cancelled ${access.reference}. Refund of ${formatNZD(refundAmount)} (${tier.refundPercent}%) needs review and manual processing via Stripe.`,
        link: `/admin/bookings/${bookingId}`,
        email: true,
      });
    } catch (e) {
      console.error("[cancel] staff notification failed:", e);
    }
  }

  // Confirmation email to customer
  try {
    const { sendCancellationEmail } = await import("@/lib/email/send-cancellation");
    const full = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: { include: { category: true, location: true } },
        category: true,
        pickupLocation: true,
        returnLocation: true,
      },
    });
    if (full) {
      await sendCancellationEmail({
        booking: full,
        vehicle: full.vehicle,
        category: full.category,
        pickupLocation: full.pickupLocation,
        returnLocation: full.returnLocation,
        refundAmount,
        refundPercent: tier.refundPercent,
        refundStatus,
      });
    }
  } catch (e) {
    console.error("[cancel] email failed:", e);
  }

  return { ok: true, refundAmount, refundPercent: tier.refundPercent };
}

export async function reserveBooking(
  bookingId: string,
  notes?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const access = await requireBookingAccess(bookingId);
  if (!access) return { ok: false, error: "Access expired." };

  if (access.status === "Cancelled") {
    return { ok: false, error: "This booking is cancelled." };
  }
  if (access.status === "Confirmed") {
    return { ok: false, error: "This booking is already confirmed." };
  }
  if (access.status === "Reserved") {
    return { ok: true };
  }
  if (access.status !== "Draft") {
    return { ok: false, error: "This booking cannot be reserved." };
  }
  if (!access.acceptedTermsAt || !access.acceptedCancellationAt) {
    return {
      ok: false,
      error: "Please accept the rental terms and cancellation policy first.",
    };
  }
  if (!access.vehicleId) {
  }

  if (access.paymentIntentId) {
    try {
      const stripe = getStripe();
      const pi = await stripe.paymentIntents.retrieve(access.paymentIntentId);
      if (pi.status !== "succeeded" && pi.status !== "canceled") {
        await stripe.paymentIntents.cancel(access.paymentIntentId);
      }
    } catch (e) {
      console.warn("[reserveBooking] could not cancel existing PI:", e);
    }
  }

  const { findBookingConflict } = await import("@/lib/booking-conflicts");
  const conflict = access.vehicleId
    ? await findBookingConflict({
        vehicleId: access.vehicleId,
    pickupAt: access.pickupDate,
    returnAt: access.returnDate,
    excludeBookingId: bookingId,
        })
    : null;
  if (conflict && !conflict.isExpiredDraft) {
    const conflictingBooking = await prisma.booking.findFirst({
      where: { reference: conflict.reference },
      select: { guestEmail: true },
    });
    const isOwnBooking = conflictingBooking?.guestEmail === access.guestEmail;
    if (isOwnBooking) {
      return {
        ok: false,
        error: `You already have booking ${conflict.reference} on this vehicle for overlapping dates.`,
      };
    }
    return {
      ok: false,
      error: "This vehicle is already booked for overlapping dates. Please choose different dates or a different vehicle.",
    };
  }

  const { getReservationSettings } = await import("@/lib/settings");
  const { reservationExpiryHours } = await getReservationSettings();
  const paymentDueAt = new Date(Date.now() + reservationExpiryHours * 3_600_000);

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: "Reserved",
      ...(notes !== undefined ? { customerNotes: notes.trim() || null } : {}),
      paymentStatus: "unpaid",
      paymentDueAt,
      expiresAt: null,
      paymentIntentId: null,
    },
  });

  try {
    const fullBooking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: true,
        pickupLocation: true,
        returnLocation: true,
      },
    });
    if (fullBooking?.vehicle) {
      const { notifyStaff } = await import("@/lib/notifications");
      await notifyStaff({
        type: "booking_reserved",
        title: `New reservation ${fullBooking.reference}`,
        body: `${fullBooking.guestName ?? "Guest"} reserved ${fullBooking.vehicle.make} ${fullBooking.vehicle.model} - awaiting payment`,
        link: `/admin/bookings/${bookingId}`,
        email: false,
      });

      const { sendReservationHeldEmail } = await import("@/lib/email/send-reservation-held");
      const { fmtNZ, fmtNZTime } = await import("@/lib/nz-time");
      await sendReservationHeldEmail({
        booking: fullBooking,
        vehicle: fullBooking.vehicle,
        pickupLocation: fullBooking.pickupLocation,
        returnLocation: fullBooking.returnLocation,
        expiresAtLabel: `${fmtNZ(paymentDueAt)} at ${fmtNZTime(paymentDueAt)}`,
      });
    }
  } catch (e) {
    console.error("[reserveBooking] notification failed:", e);
  }

  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/admin/bookings");
  return { ok: true };
}
