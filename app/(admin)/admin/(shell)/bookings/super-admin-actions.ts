"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { getGstRate } from "@/lib/settings";

const LOCKED_STATUSES = new Set(["Returned", "Closed", "Cancelled"]);

type ActionResult<T = undefined> =
  | (T extends undefined ? { ok: true } : { ok: true; data: T })
  | { ok: false; error: string };

export type CustomPriceItem = {
  name: string;
  amountCents: number;
};

function computeInclusiveGst(subtotalCents: number, gstRate: number): number {
  if (subtotalCents <= 0 || gstRate <= 0) return 0;
  return Math.round((subtotalCents * gstRate) / (1 + gstRate));
}

function rentalDaysFromDates(pickupDate: Date, returnDate: Date): number {
  return Math.max(1, Math.ceil((returnDate.getTime() - pickupDate.getTime()) / 86_400_000));
}

function parseCustomPriceJson(raw: string | null): CustomPriceItem | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { name?: unknown; amountCents?: unknown };
    const name = typeof parsed?.name === "string" ? parsed.name.trim() : "";
    const amountCents =
      typeof parsed?.amountCents === "number" && Number.isFinite(parsed.amountCents)
        ? Math.round(parsed.amountCents)
        : 0;
    if (!name || amountCents <= 0) return null;
    return { name, amountCents };
  } catch {
    return null;
  }
}

async function loadAndGuardBooking(bookingId: string, expectedUpdatedAtIso: string) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return { ok: false as const, error: "Forbidden: Super Admin access is required." };
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: { include: { category: true } },
      category: true,
      items: { include: { extra: true } },
    },
  });

  if (!booking) {
    return { ok: false as const, error: "Booking not found." };
  }

  if (LOCKED_STATUSES.has(booking.status)) {
    return {
      ok: false as const,
      error: `Booking is ${booking.status} and locked against edits.`,
    };
  }

  const expectedTime = Date.parse(expectedUpdatedAtIso);
  if (!Number.isFinite(expectedTime) || Math.abs(booking.updatedAt.getTime() - expectedTime) > 1000) {
    return {
      ok: false as const,
      error: "Booking changed since you loaded it. Refresh and review the latest values.",
    };
  }

  return { ok: true as const, auth, booking };
}

export async function updateBookingPricingAndOptions(input: {
  bookingId: string;
  expectedUpdatedAtIso: string;
  baseChanged: boolean;
  newBaseAmountCents: number;
  reason: string;
  optionsChanged: boolean;
  insuranceTierId: string | null;
  hasSecondDriver: boolean;
  extraItems: { extraId: string; quantity: number }[];
  customItemName: string;
  customItemAmountCents: number;
  confirmChange: boolean;
}): Promise<ActionResult<{ totalAmount: number; gstAmount: number }>> {
  if (!input.confirmChange) {
    return { ok: false, error: "Confirmation is required before updating pricing or options." };
  }

  const guard = await loadAndGuardBooking(input.bookingId, input.expectedUpdatedAtIso);
  if (!guard.ok) return guard;

  const { auth, booking } = guard;
  const days = rentalDaysFromDates(booking.pickupDate, booking.returnDate);

  const trimmedCustomName = input.customItemName.trim();
  const hasValidCustomItem =
    trimmedCustomName.length > 0 &&
    Number.isFinite(input.customItemAmountCents) &&
    input.customItemAmountCents > 0;

  const prevCustom = parseCustomPriceJson(booking.customPriceJson);
  const nextCustom: CustomPriceItem | null = hasValidCustomItem
    ? { name: trimmedCustomName, amountCents: Math.round(input.customItemAmountCents) }
    : null;
  const customChanged =
    (prevCustom?.name ?? "") !== (nextCustom?.name ?? "") ||
    (prevCustom?.amountCents ?? 0) !== (nextCustom?.amountCents ?? 0);

  if (!input.baseChanged && !input.optionsChanged && !customChanged) {
    return { ok: false, error: "No pricing or option changes detected." };
  }

  if (input.baseChanged) {
    if (!Number.isInteger(input.newBaseAmountCents) || input.newBaseAmountCents < 0) {
      return { ok: false, error: "Enter a valid non-negative base price." };
    }
    if (input.reason.trim().length < 3) {
      return { ok: false, error: "Enter a brief audit reason (at least 3 characters)." };
    }
  }

  const nextBaseAmount = input.baseChanged ? input.newBaseAmountCents : booking.baseAmount;

  let nextExtrasAmount = booking.extrasAmount;
  let lineInputs: { extraId: string; quantity: number; unitPrice: number; totalPrice: number }[] | null = null;
  let nextInsuranceTierId = booking.insuranceTierId;
  let nextInsuranceAmount = booking.insuranceAmount;
  let nextHasSecondDriver = booking.hasSecondDriver;

  if (input.optionsChanged) {
    const normalizedExtras = input.extraItems
      .filter((x) => Number.isInteger(x.quantity) && x.quantity > 0)
      .map((x) => ({ extraId: x.extraId, quantity: Math.min(x.quantity, 20) }));

    const extrasCatalog = normalizedExtras.length
      ? await prisma.extra.findMany({ where: { id: { in: normalizedExtras.map((x) => x.extraId) } } })
      : [];
    const extraMap = new Map(extrasCatalog.map((e) => [e.id, e]));

    lineInputs = normalizedExtras
      .map((item) => {
        const extra = extraMap.get(item.extraId);
        if (!extra) return null;
        const unitPrice = extra.pricePerDay != null ? extra.pricePerDay * days : (extra.flatPrice ?? 0);
        return {
          extraId: extra.id,
          quantity: item.quantity,
          unitPrice,
          totalPrice: unitPrice * item.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    nextExtrasAmount = lineInputs.reduce((sum, x) => sum + x.totalPrice, 0);
    nextInsuranceTierId = input.insuranceTierId;

    if (input.insuranceTierId) {
      const tier = await prisma.insuranceTier.findUnique({ where: { id: input.insuranceTierId } });
      if (!tier) return { ok: false, error: "Selected insurance cover tier was not found." };
      nextInsuranceAmount = tier.pricePerDay * days;
    } else {
      nextInsuranceAmount = 0;
    }
    nextHasSecondDriver = input.hasSecondDriver;
  }

  const customCents = nextCustom ? nextCustom.amountCents : 0;
  const subtotal = Math.max(
    0,
    nextBaseAmount -
      booking.appliedDiscountAmount +
      nextExtrasAmount +
      nextInsuranceAmount +
      customCents +
      booking.oneWayFee +
      booking.outOfHoursFee,
  );

  const gstRate = await getGstRate();
  const gstAmount = computeInclusiveGst(subtotal, gstRate);

  const before = {
    baseAmount: booking.baseAmount,
    extrasAmount: booking.extrasAmount,
    insuranceTierId: booking.insuranceTierId,
    insuranceAmount: booking.insuranceAmount,
    hasSecondDriver: booking.hasSecondDriver,
    customPriceJson: booking.customPriceJson,
    totalAmount: booking.totalAmount,
    gstAmount: booking.gstAmount,
  };

  const now = new Date();
  const trimmedReason = input.reason.trim();

  if (lineInputs !== null) {
    await prisma.bookingItem.deleteMany({ where: { bookingId: booking.id } });
    if (lineInputs.length > 0) {
      await prisma.bookingItem.createMany({
        data: lineInputs.map((l) => ({
          bookingId: booking.id,
          extraId: l.extraId,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          totalPrice: l.totalPrice,
        })),
      });
    }
  }

  const row = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      ...(input.baseChanged
        ? {
            originalDailyRate: booking.originalDailyRate ?? Math.round(booking.baseAmount / days),
            originalBaseAmount: booking.originalBaseAmount ?? booking.baseAmount,
            originalVehicleId: booking.originalVehicleId ?? booking.vehicleId,
            baseAmount: nextBaseAmount,
            priceOverrideEnabled: true,
            priceOverrideReason: trimmedReason,
            priceOverriddenAt: now,
            priceOverriddenBy: auth.user.id,
          }
        : {}),
      ...(input.optionsChanged
        ? {
            insuranceTierId: nextInsuranceTierId,
            insuranceAmount: nextInsuranceAmount,
            hasSecondDriver: nextHasSecondDriver,
            extrasAmount: nextExtrasAmount,
          }
        : {}),
      ...(customChanged
        ? {
            customPriceJson: nextCustom ? JSON.stringify(nextCustom) : null,
          }
        : {}),
      totalAmount: subtotal,
      gstAmount,
    },
    select: { totalAmount: true, gstAmount: true },
  });

  try {
    await writeAuditLog({
      userId: auth.user.id,
      action: "booking.super_admin.pricing_and_options_update",
      entity: "Booking",
      entityId: booking.id,
      before,
      after: {
        baseAmount: nextBaseAmount,
        extrasAmount: nextExtrasAmount,
        insuranceTierId: nextInsuranceTierId,
        insuranceAmount: nextInsuranceAmount,
        hasSecondDriver: nextHasSecondDriver,
        customPrice: nextCustom,
        totalAmount: row.totalAmount,
        gstAmount: row.gstAmount,
      },
    });
  } catch {
    // Do not fail a committed booking save if request headers are unavailable in edge context
  }

  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/bookings");
  return { ok: true, data: row };
}

export async function swapBookingVehicleWithSnapshot(input: {
  bookingId: string;
  expectedUpdatedAtIso: string;
  newVehicleId: string;
  confirmChange: boolean;
}): Promise<ActionResult<{ vehicleId: string; baseAmount: number; totalAmount: number }>> {
  if (!input.confirmChange) {
    return { ok: false, error: "Confirmation is required before swapping the vehicle." };
  }
  const guard = await loadAndGuardBooking(input.bookingId, input.expectedUpdatedAtIso);
  if (!guard.ok) return guard;

  const { auth, booking } = guard;
  if (booking.vehicleId === input.newVehicleId) {
    return { ok: false, error: "Select a different vehicle to swap." };
  }

  const newVehicle = await prisma.vehicle.findUnique({
    where: { id: input.newVehicleId },
    include: { category: true },
  });
  if (!newVehicle) return { ok: false, error: "Selected vehicle was not found." };

  const days = rentalDaysFromDates(booking.pickupDate, booking.returnDate);
  const originalVehicleId = booking.originalVehicleId ?? booking.vehicleId;
  const originalDailyRate = booking.originalDailyRate ?? Math.round(booking.baseAmount / days);
  const originalBaseAmount = booking.originalBaseAmount ?? booking.baseAmount;

  const nextBaseAmount = booking.priceOverrideEnabled
    ? booking.baseAmount
    : newVehicle.category.defaultDailyRate * days;

  const customItem = parseCustomPriceJson(booking.customPriceJson);
  const subtotal = Math.max(
    0,
    nextBaseAmount -
      booking.appliedDiscountAmount +
      booking.extrasAmount +
      booking.insuranceAmount +
      (customItem?.amountCents ?? 0) +
      booking.oneWayFee +
      booking.outOfHoursFee,
  );
  const gstRate = await getGstRate();
  const gstAmount = computeInclusiveGst(subtotal, gstRate);

  const row = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      vehicleId: newVehicle.id,
      categoryId: newVehicle.categoryId,
      originalVehicleId,
      originalDailyRate,
      originalBaseAmount,
      baseAmount: nextBaseAmount,
      totalAmount: subtotal,
      gstAmount,
    },
    select: { vehicleId: true, baseAmount: true, totalAmount: true },
  });

  try {
    await writeAuditLog({
      userId: auth.user.id,
      action: "booking.super_admin.vehicle_swap",
      entity: "Booking",
      entityId: booking.id,
      before: { vehicleId: booking.vehicleId, baseAmount: booking.baseAmount, totalAmount: booking.totalAmount },
      after: { vehicleId: newVehicle.id, baseAmount: row.baseAmount, totalAmount: row.totalAmount, originalVehicleId },
    });
  } catch {}

  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/bookings");
  return {
    ok: true,
    data: { vehicleId: row.vehicleId ?? newVehicle.id, baseAmount: row.baseAmount, totalAmount: row.totalAmount },
  };
}

export async function updateBookingDatesAndLocations(input: {
  bookingId: string;
  expectedUpdatedAtIso: string;
  pickupDateIso: string;
  pickupTime: string;
  returnDateIso: string;
  returnTime: string;
  pickupLocationId: string;
  returnLocationId: string;
  confirmChange: boolean;
}): Promise<ActionResult> {
  if (!input.confirmChange) {
    return { ok: false, error: "Confirmation is required before saving dates or locations." };
  }
  const guard = await loadAndGuardBooking(input.bookingId, input.expectedUpdatedAtIso);
  if (!guard.ok) return guard;

  const { auth, booking } = guard;
  const pickupDate = new Date(input.pickupDateIso);
  const returnDate = new Date(input.returnDateIso);
  if (!Number.isFinite(pickupDate.getTime()) || !Number.isFinite(returnDate.getTime()) || returnDate <= pickupDate) {
    return { ok: false, error: "Return date/time must be after pickup date/time." };
  }

  const before = {
    pickupDate: booking.pickupDate.toISOString(),
    pickupTime: booking.pickupTime,
    returnDate: booking.returnDate.toISOString(),
    returnTime: booking.returnTime,
    pickupLocationId: booking.pickupLocationId,
    returnLocationId: booking.returnLocationId,
  };

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      pickupDate,
      pickupTime: input.pickupTime.trim() || booking.pickupTime,
      returnDate,
      returnTime: input.returnTime.trim() || booking.returnTime,
      pickupLocationId: input.pickupLocationId,
      returnLocationId: input.returnLocationId,
    },
  });

  try {
    await writeAuditLog({
      userId: auth.user.id,
      action: "booking.super_admin.dates_locations_update",
      entity: "Booking",
      entityId: booking.id,
      before,
      after: {
        pickupDate: pickupDate.toISOString(),
        pickupTime: input.pickupTime,
        returnDate: returnDate.toISOString(),
        returnTime: input.returnTime,
        pickupLocationId: input.pickupLocationId,
        returnLocationId: input.returnLocationId,
      },
    });
  } catch {}

  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/bookings");
  return { ok: true };
}

export async function updateBookingCategoryAndVehicle(input: {
  bookingId: string;
  expectedUpdatedAtIso: string;
  categoryId: string;
  vehicleId: string | null;
  confirmChange: boolean;
}): Promise<ActionResult<{ categoryId: string; vehicleId: string | null; baseAmount: number; totalAmount: number }>> {
  if (!input.confirmChange) {
    return { ok: false, error: "Confirmation is required before changing category or vehicle." };
  }
  const guard = await loadAndGuardBooking(input.bookingId, input.expectedUpdatedAtIso);
  if (!guard.ok) return guard;

  const { auth, booking } = guard;
  const category = await prisma.vehicleCategory.findUnique({ where: { id: input.categoryId } });
  if (!category) {
    return { ok: false, error: "Selected category was not found." };
  }

  let nextVehicleId: string | null = input.vehicleId || null;
  if (nextVehicleId) {
    const veh = await prisma.vehicle.findUnique({ where: { id: nextVehicleId } });
    if (!veh) return { ok: false, error: "Selected vehicle was not found." };
  }

  const days = rentalDaysFromDates(booking.pickupDate, booking.returnDate);
  const originalVehicleId = booking.originalVehicleId ?? booking.vehicleId;
  const originalDailyRate = booking.originalDailyRate ?? Math.round(booking.baseAmount / days);
  const originalBaseAmount = booking.originalBaseAmount ?? booking.baseAmount;

  const categoryChanged = booking.categoryId !== category.id;
  const nextBaseAmount =
    booking.priceOverrideEnabled || !categoryChanged
      ? booking.baseAmount
      : category.defaultDailyRate * days;

  const customItem = parseCustomPriceJson(booking.customPriceJson);
  const subtotal = Math.max(
    0,
    nextBaseAmount -
      booking.appliedDiscountAmount +
      booking.extrasAmount +
      booking.insuranceAmount +
      (customItem?.amountCents ?? 0) +
      booking.oneWayFee +
      booking.outOfHoursFee,
  );
  const gstRate = await getGstRate();
  const gstAmount = computeInclusiveGst(subtotal, gstRate);

  const before = {
    categoryId: booking.categoryId,
    vehicleId: booking.vehicleId,
    baseAmount: booking.baseAmount,
    totalAmount: booking.totalAmount,
    gstAmount: booking.gstAmount,
  };

  const row = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      categoryId: category.id,
      vehicleId: nextVehicleId,
      originalVehicleId,
      originalDailyRate,
      originalBaseAmount,
      baseAmount: nextBaseAmount,
      totalAmount: subtotal,
      gstAmount,
    },
    select: { categoryId: true, vehicleId: true, baseAmount: true, totalAmount: true },
  });

  try {
    await writeAuditLog({
      userId: auth.user.id,
      action: "booking.super_admin.category_vehicle_update",
      entity: "Booking",
      entityId: booking.id,
      before,
      after: { ...row, gstAmount, originalVehicleId },
    });
  } catch {}

  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/bookings");
  return { ok: true, data: row };
}

export async function updateBookingDrivers(input: {
  bookingId: string;
  expectedUpdatedAtIso: string;
  primaryDriver?: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    dateOfBirth: string;
    licenceNumber: string;
    licenceCountry: string;
    licenceExpiry: string;
  };
  additionalDrivers: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    dateOfBirth: string;
    licenceNumber: string;
    licenceCountry: string;
    licenceExpiry: string;
  }[];
}): Promise<ActionResult> {
  const guard = await loadAndGuardBooking(input.bookingId, input.expectedUpdatedAtIso);
  if (!guard.ok) return guard;

  const { auth, booking } = guard;
  const cleanedExtras = input.additionalDrivers
    .map((d) => ({
      fullName: d.fullName.trim(),
      email: d.email.trim(),
      phone: d.phone.trim(),
      address: d.address.trim(),
      dateOfBirth: d.dateOfBirth.trim(),
      licenceNumber: d.licenceNumber.trim(),
      licenceCountry: d.licenceCountry.trim(),
      licenceExpiry: d.licenceExpiry.trim(),
    }))
    .filter((d) => d.fullName.length > 0);

  const primary = input.primaryDriver
    ? {
        fullName: input.primaryDriver.fullName.trim(),
        email: input.primaryDriver.email.trim(),
        phone: input.primaryDriver.phone.trim(),
        address: input.primaryDriver.address.trim(),
        dateOfBirth: input.primaryDriver.dateOfBirth.trim(),
        licenceNumber: input.primaryDriver.licenceNumber.trim(),
        licenceCountry: input.primaryDriver.licenceCountry.trim(),
        licenceExpiry: input.primaryDriver.licenceExpiry.trim(),
      }
    : null;

  // Split fullName into firstName/lastName so existing driverJson readers stay consistent
  const splitName = (full: string) => {
    const parts = full.trim().split(/\s+/);
    return {
      firstName: parts[0] ?? "",
      lastName: parts.slice(1).join(" "),
    };
  };

  const existingDriverJson =
    booking.driverJson && typeof booking.driverJson === "object" && !Array.isArray(booking.driverJson)
      ? (booking.driverJson as Record<string, unknown>)
      : {};

  const nextDriverJson = primary
    ? {
        ...existingDriverJson,
        ...splitName(primary.fullName),
        fullName: primary.fullName,
        email: primary.email,
        phone: primary.phone,
        address: primary.address,
        dateOfBirth: primary.dateOfBirth,
        licenceNumber: primary.licenceNumber,
        licenceCountry: primary.licenceCountry,
        licenceExpiry: primary.licenceExpiry,
      }
    : booking.driverJson;

  const firstExtra = cleanedExtras[0] ?? null;
  const nextDriver2Json = firstExtra
    ? {
        ...splitName(firstExtra.fullName),
        fullName: firstExtra.fullName,
        email: firstExtra.email,
        phone: firstExtra.phone,
        address: firstExtra.address,
        dateOfBirth: firstExtra.dateOfBirth,
        licenceNumber: firstExtra.licenceNumber,
        licenceCountry: firstExtra.licenceCountry,
        licenceExpiry: firstExtra.licenceExpiry,
      }
    : null;

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      ...(primary
        ? {
            guestName: primary.fullName || booking.guestName,
            guestEmail: primary.email || booking.guestEmail,
            guestPhone: primary.phone || booking.guestPhone,
            driverAddress: primary.address || null,
            driverDob: primary.dateOfBirth || null,
            driverLicenceNumber: primary.licenceNumber || null,
            driverLicenceCountry: primary.licenceCountry || null,
            driverLicenceExpiry: primary.licenceExpiry || null,
            driverJson: nextDriverJson,
          }
        : {}),
      driver2Json: nextDriver2Json,
      additionalDriversJson: cleanedExtras.length > 0 ? JSON.stringify(cleanedExtras) : null,
      hasSecondDriver: cleanedExtras.length > 0,
    } as Record<string, unknown>,
  });

  try {
    await writeAuditLog({
      userId: auth.user.id,
      action: "booking.super_admin.drivers_update",
      entity: "Booking",
      entityId: booking.id,
      before: {
        guestName: booking.guestName,
        guestEmail: booking.guestEmail,
        guestPhone: booking.guestPhone,
        hasSecondDriver: booking.hasSecondDriver,
      },
      after: {
        primaryDriver: primary,
        additionalCount: cleanedExtras.length,
      },
    });
  } catch {}

  revalidatePath(`/admin/bookings/${booking.id}`);
  return { ok: true };
}
