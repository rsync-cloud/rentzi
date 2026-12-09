"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { getBookingBufferMinutes } from "@/lib/settings";

export async function allocateVehicle(
  bookingId: string,
  vehicleId: string,
): Promise<{ ok: true; crossCategory: boolean } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status === "Cancelled" || booking.status === "Closed") {
    return { ok: false, error: `Cannot allocate a ${booking.status} booking.` };
  }

  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    include: { category: true },
  });
  if (!vehicle) return { ok: false, error: "Vehicle not found." };
  if (vehicle.archived || vehicle.status === "Retired") {
    return { ok: false, error: "Vehicle is archived or retired." };
  }

  const blockConflict = await prisma.vehicleBlock.findFirst({
    where: {
      vehicleId,
      AND: [
        { startDate: { lt: booking.returnDate } },
        { endDate: { gt: booking.pickupDate } },
      ],
    },
    select: { id: true },
  });
  if (blockConflict) {
    return { ok: false, error: "Vehicle has an active maintenance/block during these dates." };
  }

  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(booking.pickupDate.getTime() - bufferMs);
  const expandedReturn = new Date(booking.returnDate.getTime() + bufferMs);

  const conflict = await prisma.booking.findFirst({
    where: {
      id: { not: bookingId },
      vehicleId,
      status: { notIn: ["Cancelled"] },
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
      ],
    },
    select: { reference: true },
  });
  if (conflict) {
    return {
      ok: false,
      error: `Conflict with ${conflict.reference} (includes ${bufferMs / 60_000}min buffer).`,
    };
  }

  const crossCategory = vehicle.categoryId !== booking.categoryId;

  await prisma.booking.update({
    where: { id: bookingId },
    data: { vehicleId },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.allocate",
    entity: "Booking",
    entityId: bookingId,
    before: { vehicleId: booking.vehicleId, categoryId: booking.categoryId },
    after: {
      vehicleId,
      allocatedVehicleCategoryId: vehicle.categoryId,
      allocatedVehicleCategoryName: vehicle.category.name,
      crossCategory,
    },
  });

  revalidatePath("/admin/bookings/unallocated");
  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/calendar");
  return { ok: true, crossCategory };
}
