"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { getBookingBufferMinutes } from "@/lib/settings";

export async function allocateVehicle(
  bookingId: string,
  vehicleId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status === "Cancelled" || booking.status === "Closed") {
    return { ok: false, error: `Cannot allocate a ${booking.status} booking.` };
  }

  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  if (!vehicle) return { ok: false, error: "Vehicle not found." };
  if (vehicle.archived) return { ok: false, error: "Vehicle is archived." };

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
    return { ok: false, error: `Conflict with ${conflict.reference} (includes ${bufferMs / 60_000}min buffer).` };
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: { vehicleId },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.allocate",
    entity: "Booking",
    entityId: bookingId,
    before: { vehicleId: booking.vehicleId },
    after: { vehicleId },
  });

  revalidatePath("/admin/bookings/unallocated");
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/calendar");
  return { ok: true };
}
