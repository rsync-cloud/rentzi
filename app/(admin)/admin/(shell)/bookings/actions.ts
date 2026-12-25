"use server";

import { serializeStringArray } from "@/lib/json-array";
import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite, requireRole } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { getStripe } from "@/lib/stripe";
import { createSignedR2ReadUrl, createSignedR2UploadUrl, extractR2KeyFromStoredValue } from "@/lib/storage";
import { isFuelLevel } from "@/lib/booking-inspection";
import { z } from "zod";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import {getMaxBookingWindowDays, getGstRate} from "@/lib/settings";
import { findBookingConflict } from "@/lib/booking-conflicts";
import { computePricing } from "@/lib/pricing";
import { sendBookingConfirmationEmail } from "@/lib/email/send-booking-confirmation";

async function loadBooking(id: string) {
  return prisma.booking.findUnique({
    where: { id },
    include: { vehicle: true },
  });
}

const inspectionInputSchema = z.object({
  odometer: z.coerce.number().int().min(0),
  fuelLevel: z.string().refine(isFuelLevel, { message: "Invalid fuel level" }),
  notes: z.string().trim().max(1000).optional(),
  photoPaths: z.array(z.string()).max(8).default([]),
});

export async function markBookingHired(input: {
  bookingId: string;
  odometer: number;
  fuelLevel: string;
  notes?: string;
  photoPaths?: string[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const parsed = inspectionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: { vehicle: true },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Confirmed") {
    return { ok: false, error: `Booking is ${booking.status}, not Confirmed.` };
  }
  if (!booking.vehicleId || !booking.vehicle) {
    return { ok: false, error: "Booking has no vehicle allocated. Allocate a vehicle first." };
  }
  if (d.odometer < booking.vehicle.odometer) {
    return {
      ok: false,
      error: `Odometer must be at least ${booking.vehicle.odometer.toLocaleString()} km (current vehicle reading).`,
    };
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.booking.update({
      where: { id: input.bookingId },
      data: {
        status: "Hired",
        pickupOdometer: d.odometer,
        pickupFuelLevel: d.fuelLevel,
        pickupInspectedAt: now,
        pickupInspectedBy: auth.user.id,
        pickupPhotoPaths: serializeStringArray(d.photoPaths),
        pickupNotes: d.notes || null,
      },
    }),
    prisma.vehicle.update({
      where: { id: booking.vehicleId! },
      data: { status: "On hire", odometer: d.odometer },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.check_in",
    entity: "Booking",
    entityId: input.bookingId,
    before: { status: booking.status },
    after: {
      status: "Hired",
      odometer: d.odometer,
      fuelLevel: d.fuelLevel,
      photoCount: (d.photoPaths ?? []).length,
    },
  });

  revalidatePath(`/admin/bookings/${input.bookingId}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/pickups");
  revalidatePath("/admin");
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function markBookingReturned(input: {
  bookingId: string;
  odometer: number;
  fuelLevel: string;
  notes?: string;
  photoPaths?: string[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const parsed = inspectionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: { vehicle: true },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Hired" && booking.status !== "Overdue") {
    return { ok: false, error: `Booking is ${booking.status}, not Hired or Overdue.` };
  }
  if (booking.pickupOdometer != null && d.odometer < booking.pickupOdometer) {
    return {
      ok: false,
      error: `Odometer must be at least ${booking.pickupOdometer.toLocaleString()} km (pickup reading).`,
    };
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.booking.update({
      where: { id: input.bookingId },
      data: {
        status: "Returned",
        returnOdometer: d.odometer,
        returnFuelLevel: d.fuelLevel,
        returnInspectedAt: now,
        returnInspectedBy: auth.user.id,
        returnPhotoPaths: serializeStringArray(d.photoPaths),
        returnNotes: d.notes || null,
        // Generate review token now so the review-request cron can use it
        reviewToken: booking.reviewToken ?? randomBytes(24).toString("base64url"),
      },
    }),
    ...(booking.vehicleId
      ? [
          prisma.vehicle.update({
            where: { id: booking.vehicleId },
            data: { status: "Available", odometer: d.odometer },
          }),
        ]
      : []),
  ]);

  await prisma.notification.create({
    data: {
      userId: auth.user.id,
      type: "booking.returned",
      title: `Vehicle returned: ${booking.reference}`,
      body: booking.vehicle
        ? `${booking.vehicle.make} ${booking.vehicle.model} (${booking.vehicle.rego}) checked back in at ${d.odometer.toLocaleString()} km.`
        : `Booking ${booking.reference} marked returned.`,
      link: `/admin/bookings/${input.bookingId}`,
    },
  }).catch(() => null);

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.check_out",
    entity: "Booking",
    entityId: input.bookingId,
    before: { status: booking.status },
    after: {
      status: "Returned",
      odometer: d.odometer,
      fuelLevel: d.fuelLevel,
      photoCount: (d.photoPaths ?? []).length,
    },
  });

  revalidatePath(`/admin/bookings/${input.bookingId}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/pickups");
  revalidatePath("/admin");
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function markBookingClosed(bookingId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await loadBooking(bookingId);
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Returned") {
    return { ok: false, error: `Booking is ${booking.status}, not Returned.` };
  }

  const bookingWithRefunds = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { totalAmount: true, paidAmount: true, refunds: { select: { amount: true } } },
  });
  if (bookingWithRefunds) {
    const refunded = bookingWithRefunds.refunds.reduce((s, r) => s + r.amount, 0);
    const netPaid = Math.max(0, bookingWithRefunds.paidAmount - refunded);
    const balanceDue = bookingWithRefunds.totalAmount - netPaid;
    if (balanceDue > 0) {
      return {
        ok: false,
        error: `Cannot close booking with an outstanding balance of NZD ${(balanceDue / 100).toFixed(2)}. Collect or settle the balance first.`,
      };
    }
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "Closed", closedAt: new Date() },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.mark_closed",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status },
    after: { status: "Closed" },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath("/admin/bookings");
  return { ok: true };
}

export async function cancelBookingAdmin(
  bookingId: string,
  reason: string,
  refundFull: boolean,
): Promise<{ ok: true; refundAmount: number } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin required to cancel with refund." };

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { vehicle: true, payments: true, refunds: true },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status === "Cancelled") return { ok: false, error: "Already cancelled." };
  if (booking.status === "Closed") return { ok: false, error: "Cannot cancel a closed booking." };

  const alreadyRefunded = booking.refunds.reduce((sum, r) => sum + r.amount, 0);
  const refundable = booking.paidAmount - alreadyRefunded;
  const refundAmount = refundFull ? refundable : 0;

  let stripeRefundId: string | null = null;
  if (refundAmount > 0 && booking.paymentIntentId) {
    try {
      const stripe = getStripe();
      const refund = await stripe.refunds.create({
        payment_intent: booking.paymentIntentId,
        amount: refundAmount,
        reason: "requested_by_customer",
        metadata: { bookingId, cancelledBy: "admin" },
      });
      stripeRefundId = refund.id;
    } catch (e) {
      return { ok: false, error: `Stripe refund failed: ${e instanceof Error ? e.message : "Unknown"}.` };
    }
  }

  const paidPayment = booking.payments.find((p) => p.status === "succeeded" && p.amount > 0);

  await prisma.$transaction([
    prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: "Cancelled",
        cancelledAt: new Date(),
        cancellationReason: reason || "Cancelled by staff",
      },
    }),
    ...(refundAmount > 0 && paidPayment
      ? [
          prisma.refund.create({
            data: {
              bookingId,
              paymentId: paidPayment.id,
              amount: refundAmount,
              reason: reason || "Cancelled by staff",
              stripeRefundId,
            },
          }),
        ]
      : []),
    ...((booking.status === "Hired" || booking.status === "Overdue") && booking.vehicleId
      ? [
          prisma.vehicle.update({
            where: { id: booking.vehicleId },
            data: { status: "Available" },
          }),
        ]
      : []),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.cancel_admin",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status, paidAmount: booking.paidAmount },
    after: { status: "Cancelled", refundAmount },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin");
  return { ok: true, refundAmount };
}

export async function refundBooking(
  bookingId: string,
  amountCents: number,
  reason: string,
): Promise<{ ok: true; refundAmount: number } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin required to issue refunds." };

  if (amountCents <= 0) return { ok: false, error: "Amount must be positive." };

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payments: true, refunds: true },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (!booking.paymentIntentId) return { ok: false, error: "No payment on file." };

  const alreadyRefunded = booking.refunds.reduce((sum, r) => sum + r.amount, 0);
  const refundable = booking.paidAmount - alreadyRefunded;
  if (amountCents > refundable) {
    return {
      ok: false,
      error: `Max refund is ${(refundable / 100).toFixed(2)} NZD (${(alreadyRefunded / 100).toFixed(2)} already refunded).`,
    };
  }

  let stripeRefundId: string | null = null;
  try {
    const stripe = getStripe();
    const refund = await stripe.refunds.create({
      payment_intent: booking.paymentIntentId,
      amount: amountCents,
      reason: "requested_by_customer",
      metadata: { bookingId },
    });
    stripeRefundId = refund.id;
  } catch (e) {
    return { ok: false, error: `Stripe refund failed: ${e instanceof Error ? e.message : "Unknown"}.` };
  }

  const paidPayment = booking.payments.find((p) => p.status === "succeeded" && p.amount > 0);
  if (!paidPayment) return { ok: false, error: "No successful payment found on booking." };

  await prisma.refund.create({
    data: {
      bookingId,
      paymentId: paidPayment.id,
      amount: amountCents,
      reason: reason || "Partial refund",
      stripeRefundId,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.refund",
    entity: "Booking",
    entityId: bookingId,
    after: { refundAmount: amountCents, reason, stripeRefundId },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  return { ok: true, refundAmount: amountCents };
}

export async function updateBookingNotes(
  bookingId: string,
  notes: { internal?: string; customer?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Booking not found." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      ...(notes.internal !== undefined ? { notesInternal: notes.internal || null } : {}),
      ...(notes.customer !== undefined ? { notesCustomer: notes.customer || null } : {}),
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.update_notes",
    entity: "Booking",
    entityId: bookingId,
    before: { notesInternal: booking.notesInternal, notesCustomer: booking.notesCustomer },
    after: notes,
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  return { ok: true };
}

// ── Inspection photo helpers ──

export async function requestInspectionPhotoUploadUrls(
  bookingId: string,
  mode: "pickup" | "return",
  files: { name: string; size: number; type: string }[],
): Promise<
  | { ok: true; urls: { signedUrl: string; path: string; signedReadUrl: string | null }[] }
  | { ok: false; error: string }
> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
  for (const f of files) {
    if (!ALLOWED.includes(f.type)) return { ok: false, error: `Unsupported type: ${f.type}` };
    if (f.size > 10 * 1024 * 1024) return { ok: false, error: `${f.name} exceeds 10 MB` };
  }

  const stamp = Date.now();

  const urls = await Promise.all(
    files.map(async (f, i) => {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `inspections/${bookingId}/${mode}-${stamp}-${i}.${ext}`;
      const signedUrl = await createSignedR2UploadUrl({
        key: path,
        contentType: f.type,
        maxBytes: 10 * 1024 * 1024,
      });
      let signedReadUrl: string | null = null;
      try {
        signedReadUrl = await createSignedR2ReadUrl(path, 3600);
      } catch (e) {
        console.error("[inspection] read sign failed for", path, e);
      }
      return {
        signedUrl,
        path,
        signedReadUrl,
      };
    }),
  );

  return { ok: true, urls };
}

export async function getInspectionPhotoUrl(path: string): Promise<string | null> {
  const key = extractR2KeyFromStoredValue(path);
  if (!key) return null;
  try {
    return await createSignedR2ReadUrl(key, 3600);
  } catch {
    return null;
  }
}


// -- Phase 3d-2a: Resend confirmation + Extend booking --

export async function resendBookingConfirmation(
  bookingId: string,
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: { include: { category: true, location: true } },
      pickupLocation: true,
      returnLocation: true,
    },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (!booking.vehicle) return { ok: false, error: "No vehicle allocated." };
  if (booking.status === "Reserved") {
    return { ok: false, error: "Booking is still Reserved (unpaid). Confirm payment first." };
  }
  if (!booking.guestEmail) {
    return { ok: false, error: "Booking has no customer email on file." };
  }

  await sendBookingConfirmationEmail({
    booking,
    vehicle: booking.vehicle,
    pickupLocation: booking.pickupLocation,
    returnLocation: booking.returnLocation,
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.resend_confirmation",
    entity: "Booking",
    entityId: bookingId,
    after: { to: booking.guestEmail },
  });

  revalidatePath("/admin/bookings/" + bookingId);
  return { ok: true, email: booking.guestEmail };
}


const extendSchema = z.object({
  bookingId: z.string().min(1),
  newReturnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date (YYYY-MM-DD)"),
  newReturnTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid time (HH:MM)"),
});

export async function extendBooking(input: {
  bookingId: string;
  newReturnDate: string;
  newReturnTime: string;
}): Promise<
  | { ok: true; newTotal: number; additionalCharge: number }
  | { ok: false; error: string }
> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok)
    return { ok: false, error: "Manager or Super Admin required to extend bookings." };

  const parsed = extendSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: d.bookingId },
    include: {
      category: true,
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
      items: true,
    },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (!booking.vehicle) return { ok: false, error: "Booking has no vehicle allocated." };
  if (booking.status !== "Confirmed" && booking.status !== "Hired" && booking.status !== "Overdue") {
    return {
      ok: false,
      error: `Cannot extend a ${booking.status} booking. Only Confirmed, Hired, or Overdue bookings can be extended.`,
    };
  }

  let newReturnUtc: Date;
  try {
    newReturnUtc = nzDateTimeToUtc(d.newReturnDate, d.newReturnTime);
  } catch {
    return { ok: false, error: "Invalid date/time combination." };
  }

  if (newReturnUtc <= booking.returnDate) {
    return { ok: false, error: "New return must be after the current return date." };
  }
  if (newReturnUtc <= booking.pickupDate) {
    return { ok: false, error: "Return must be after pickup." };
  }

  const maxWindow = await getMaxBookingWindowDays();
  const maxReturn = new Date(booking.pickupDate.getTime() + maxWindow * 86_400_000);
  if (newReturnUtc > maxReturn) {
    return {
      ok: false,
      error: `Return date is too far out (max ${maxWindow} days from pickup).`,
    };
  }

  const conflict = await findBookingConflict({
    vehicleId: booking.vehicleId!,
    pickupAt: booking.pickupDate,
    returnAt: newReturnUtc,
    excludeBookingId: booking.id,
  });
  if (conflict && !conflict.isExpiredDraft) {
    return {
      ok: false,
      error: `Conflicts with booking ${conflict.reference}. Reschedule that booking or pick a different date.`,
    };
  }

  const pricing = await computePricing({
    vehicle: {
      dailyRate: booking.category?.defaultDailyRate ?? booking.vehicle.category.defaultDailyRate,
      oneWayEligible: booking.vehicle.oneWayEligible,
    },
    pickupDate: booking.pickupDate,
    returnDate: newReturnUtc,
    pickupLocationId: booking.pickupLocationId,
    returnLocationId: booking.returnLocationId,
    pickupLocationName: booking.pickupLocation.name,
    returnLocationName: booking.returnLocation.name,
    insuranceTierId: booking.insuranceTierId,
    extras: booking.items.map((i) => ({ extraId: i.extraId, quantity: i.quantity })),
    promoCode: booking.promoCode,
    customerId: booking.customerId,
    hasSecondDriver: booking.hasSecondDriver,
    now: new Date(),
  });

  const msPerDay = 86_400_000;
  const originalDays = Math.max(1, Math.ceil((booking.returnDate.getTime() - booking.pickupDate.getTime()) / msPerDay));
  const extendedDays = Math.max(1, Math.ceil((newReturnUtc.getTime() - booking.pickupDate.getTime()) / msPerDay));
  const incrementalDays = Math.max(1, extendedDays - originalDays);
  const extensionDailyRate = booking.vehicle.category.defaultDailyRate;
  const incrementalBase = extensionDailyRate * incrementalDays;
  const perDayInsurance = booking.insuranceTierId
    ? Math.round((booking.insuranceAmount || 0) / originalDays)
    : 0;
  const incrementalInsurance = perDayInsurance * incrementalDays;
  const incrementalSubtotal = incrementalBase + incrementalInsurance;
  const gstRate = await getGstRate();
  const incrementalGst = Math.round((incrementalSubtotal * gstRate) / (1 + gstRate));
  const incrementalTotal = incrementalSubtotal + incrementalGst;

  const oldTotal = booking.totalAmount;
  const newTotal = oldTotal + incrementalTotal;
  const additionalCharge = newTotal - oldTotal;

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      returnDate: newReturnUtc,
      returnTime: d.newReturnTime,
      baseAmount: booking.baseAmount + incrementalBase,
      insuranceAmount: booking.insuranceAmount + incrementalInsurance,
      gstAmount: booking.gstAmount + incrementalGst,
      totalAmount: newTotal,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.extend",
    entity: "Booking",
    entityId: booking.id,
    before: { returnDate: booking.returnDate.toISOString(), totalAmount: oldTotal },
    after: {
      returnDate: newReturnUtc.toISOString(),
      returnTime: d.newReturnTime,
      totalAmount: newTotal,
      additionalCharge,
    },
  });

  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/calendar");
  revalidatePath("/admin");
  revalidatePath("/admin/pickups");

  return { ok: true, newTotal, additionalCharge };
}

export async function markBalancePaid(
  bookingId: string,
  method: "cash" | "card" | "eftpos" | "external",
): Promise<{ ok: true; amount: number } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) {
    return {
      ok: false,
      error: auth.reason === "unauthenticated" ? "Not signed in." : "Manager or Super Admin access required.",
    };
  }

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Booking not found." };

  if (booking.paymentStatus !== "deposit_paid") {
    return { ok: false, error: "This booking does not have a deposit to collect." };
  }

  const balance = booking.totalAmount - booking.paidAmount;
  if (balance <= 0) {
    return { ok: false, error: "No balance remaining on this booking." };
  }

  const extId = `ext_${method}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  await prisma.$transaction([
    prisma.payment.create({
      data: {
        bookingId,
        stripeIntentId: extId,
        amount: balance,
        currency: "nzd",
        status: "succeeded",
        method,
      },
    }),
    prisma.booking.update({
      where: { id: bookingId },
      data: {
        paidAmount: booking.totalAmount,
        paymentStatus: "paid_full",
        depositPaidAmount: 0,
      },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.balance_collected",
    entity: "Booking",
    entityId: bookingId,
    before: { paymentStatus: "deposit_paid", paidAmount: booking.paidAmount },
    after: { paymentStatus: "paid_full", paidAmount: booking.totalAmount, method },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath("/admin/bookings");
  return { ok: true, amount: balance };
}


export async function sendBookingDocumentEmail(
  bookingId: string,
  docType: "invoice" | "receipt" | "agreement" | "bond",
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
      customer: true,
    },
  });
  if (!booking) return { ok: false, error: "Booking not found." };

  const driver = (booking.driverJson ?? {}) as Record<string, string>;
  const recipientEmail = booking.guestEmail ?? driver.email ?? null;
  if (!recipientEmail) {
    return { ok: false, error: "No customer email on file for this booking." };
  }

  const { generateBookingPdfBuffer } = await import("@/lib/pdf/generate-booking-pdf");
  const { getResend, FROM_EMAIL } = await import("@/lib/email/resend");
  const { writeAuditLog } = await import("@/lib/audit");

  const labelMap: Record<typeof docType, string> = {
    invoice: "Tax Invoice",
    receipt: "Payment Receipt",
    agreement: "Rental Agreement",
    bond: "Security Bond Details",
  };
  const docLabel = labelMap[docType];

  let pdfBuffer: Buffer | null = null;
  try {
    const generated = await generateBookingPdfBuffer(booking.id, docType);
    if (generated) pdfBuffer = generated.buffer;
  } catch (e) {
    console.error("[admin/bookings] PDF generation failed for document email:", e);
    return { ok: false, error: "Failed to generate PDF attachment." };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const downloadUrl = booking.accessToken
    ? `${appUrl}/api/bookings/${booking.id}/pdf?docType=${docType}&token=${encodeURIComponent(booking.accessToken)}`
    : `${appUrl}/api/bookings/${booking.id}/pdf?docType=${docType}`;

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">RENTZI</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 14px">${docLabel} - ${booking.reference}</h1>
      <p style="color:#7A756C;line-height:1.6;margin:0 0 18px">
        Hi ${booking.guestName ?? "there"}, please find your <strong>${docLabel}</strong> attached as a PDF for booking reference
        <strong style="font-family:ui-monospace,monospace;color:#1C1B18">${booking.reference}</strong>.
      </p>
      <p style="margin:20px 0">
        <a href="${downloadUrl}" style="display:inline-block;background:#2A4D3A;color:#F7F4EE;padding:11px 20px;border-radius:4px;text-decoration:none;font-weight:500">
          Download ${docLabel} PDF
        </a>
      </p>
      <p style="color:#7A756C;font-size:12px;line-height:1.6;margin-top:20px">
        Need assistance? Reply to this email or call ${booking.pickupLocation.phone ?? "our team"}.
      </p>
    </div>
  `;

  const { error } = await getResend().emails.send({
    from: FROM_EMAIL,
    to: recipientEmail,
    subject: `Rentzi ${docLabel} - ${booking.reference}`,
    html,
    ...(pdfBuffer
      ? {
          attachments: [
            {
              filename: `rentzi-${docType}-${booking.reference}.pdf`,
              content: pdfBuffer,
            },
          ],
        }
      : {}),
  });

  if (error) {
    console.error("[admin/bookings] Document email send failed:", error);
    return { ok: false, error: "Failed to send email. Please try again." };
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking_document_emailed",
    entity: "Booking",
    entityId: booking.id,
    after: {
      reference: booking.reference,
      docType,
      recipientEmail,
    },
  });

  revalidatePath(`/admin/bookings/${booking.id}`);
  return { ok: true, email: recipientEmail };
}

export async function updateBookingCategoryAndSendInvoice(input: {
  bookingId: string;
  newCategoryId: string;
}): Promise<{ ok: boolean; error?: string; emailSent?: boolean }> {
  const auth = await requireWrite();
  if (!auth.ok) {
    return { ok: false, error: "Unauthorized" };
  }

  const bookingId = input.bookingId?.trim();
  const newCategoryId = input.newCategoryId?.trim();
  if (!bookingId || !newCategoryId) {
    return { ok: false, error: "Booking and target category are required." };
  }

  const [booking, targetCategory] = await Promise.all([
    prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: { include: { category: true } },
        category: true,
        pickupLocation: true,
        returnLocation: true,
        items: true,
      },
    }),
    prisma.vehicleCategory.findUnique({
      where: { id: newCategoryId },
    }),
  ]);

  if (!booking) {
    return { ok: false, error: "Booking not found." };
  }
  if (!targetCategory) {
    return { ok: false, error: "Selected vehicle category not found." };
  }

  const previousCategoryName =
    booking.category?.name ?? booking.vehicle?.category?.name ?? "Unassigned Category";
  const previousCategoryId = booking.categoryId ?? booking.vehicle?.categoryId ?? null;
  const previousTotalAmount = booking.totalAmount;

  const shouldUnassignVehicle =
    Boolean(booking.vehicleId) &&
    booking.vehicle?.categoryId !== undefined &&
    booking.vehicle.categoryId !== targetCategory.id;

  const pricing = await computePricing({
    vehicle: {
      dailyRate: targetCategory.defaultDailyRate,
      oneWayEligible: targetCategory.oneWayEligible,
      categorySlug: targetCategory.slug,
    },
    pickupDate: booking.pickupDate,
    returnDate: booking.returnDate,
    pickupLocationId: booking.pickupLocationId,
    returnLocationId: booking.returnLocationId,
    pickupLocationName: booking.pickupLocation.name,
    returnLocationName: booking.returnLocation.name,
    insuranceTierId: booking.insuranceTierId,
    extras: booking.items.map((i) => ({ extraId: i.extraId, quantity: i.quantity })),
    promoCode: booking.promoCode,
    customerId: booking.customerId,
    hasSecondDriver: booking.hasSecondDriver,
    now: new Date(),
  });

  const updatedBooking = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      categoryId: targetCategory.id,
      ...(shouldUnassignVehicle ? { vehicleId: null } : {}),
      baseAmount: pricing.baseAmount,
      lengthDiscount: pricing.lengthDiscount,
      promoDiscount: pricing.promoDiscount,
      appliedDiscountKind: pricing.appliedDiscountKind,
      appliedDiscountLabel: pricing.appliedDiscountLabel,
      appliedDiscountAmount: pricing.appliedDiscountAmount,
      extrasAmount: pricing.extrasAmount,
      insuranceAmount: pricing.insuranceAmount,
      oneWayFee: pricing.oneWayFee,
      outOfHoursFee: pricing.outOfHoursFee,
      gstAmount: pricing.gstAmount,
      totalAmount: pricing.total,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.category.update",
    entity: "Booking",
    entityId: booking.id,
    before: {
      categoryId: previousCategoryId,
      categoryName: previousCategoryName,
      totalAmount: previousTotalAmount,
    },
    after: {
      categoryId: targetCategory.id,
      categoryName: targetCategory.name,
      dailyRate: targetCategory.defaultDailyRate,
      totalAmount: pricing.total,
      unassignedVehicleId: shouldUnassignVehicle ? booking.vehicleId : null,
    },
  });

  let emailSent = false;
  try {
    const { sendBookingCategoryUpdatedEmail } = await import(
      "@/lib/email/send-booking-category-updated"
    );
    const mailResult = await sendBookingCategoryUpdatedEmail({
      booking: updatedBooking,
      previousCategoryName,
      newCategory: targetCategory,
      pickupLocation: booking.pickupLocation,
      returnLocation: booking.returnLocation,
      previousTotalAmount,
    });
    emailSent = Boolean(mailResult?.sent);
  } catch (err) {
    console.error("[admin] Failed to send updated category invoice email:", err);
  }

  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/bookings/unallocated");
  revalidatePath("/admin");
  revalidatePath(`/booking/${booking.id}`);
  revalidatePath(`/booking/${booking.id}/receipt`);
  revalidatePath(`/booking/${booking.id}/details`);
  revalidatePath(`/booking/${booking.id}/confirmation`);
  revalidatePath("/account/bookings");

  return { ok: true, emailSent };
}

export async function updateBookingCategory(input: {
  bookingId: string;
  newCategoryId: string;
}): Promise<{ ok: true; totalAmount: number } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: { pickupLocation: true, returnLocation: true, items: true },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status === "Closed" || booking.status === "Cancelled") {
    return { ok: false, error: `Cannot change category on a ${booking.status} booking.` };
  }

  const targetCategory = await prisma.vehicleCategory.findUnique({ where: { id: input.newCategoryId } });
  if (!targetCategory) return { ok: false, error: "Target category not found." };

  const days = Math.max(1, Math.ceil((booking.returnDate.getTime() - booking.pickupDate.getTime()) / 86_400_000));
  const nextBase = targetCategory.defaultDailyRate * days;
  const delta = nextBase - booking.baseAmount;
  const nextTotal = Math.max(0, booking.totalAmount + delta);

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      categoryId: targetCategory.id,
      baseAmount: nextBase,
      totalAmount: nextTotal,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.category_updated",
    entity: "Booking",
    entityId: booking.id,
    before: { categoryId: booking.categoryId, totalAmount: booking.totalAmount },
    after: { categoryId: targetCategory.id, totalAmount: nextTotal },
  });

  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/reservations");
  return { ok: true, totalAmount: nextTotal };
}
