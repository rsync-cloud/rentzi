"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";

export async function checkInBooking(bookingId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { vehicle: true } });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Confirmed") return { ok: false, error: `Booking is ${booking.status}, not Confirmed.` };

  await prisma.$transaction(async (tx) => {
    await tx.booking.update({ where: { id: bookingId }, data: { status: "Hired" } });
    if (booking.vehicleId) {
      await tx.vehicle.update({ where: { id: booking.vehicleId }, data: { status: "On hire" } });
    }
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.check_in",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status },
    after: { status: "Hired" },
  });

  revalidatePath("/admin/pickups");
  revalidatePath("/admin");
  revalidatePath(`/admin/bookings/${bookingId}`);
  return { ok: true };
}

export async function checkOutBooking(bookingId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { vehicle: true } });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Hired") return { ok: false, error: `Booking is ${booking.status}, not Hired.` };

  await prisma.$transaction(async (tx) => {
    await tx.booking.update({ where: { id: bookingId }, data: { status: "Returned" } });
    if (booking.vehicleId) {
      await tx.vehicle.update({ where: { id: booking.vehicleId }, data: { status: "Available" } });
    }
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.check_out",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status },
    after: { status: "Returned" },
  });

  revalidatePath("/admin/pickups");
  revalidatePath("/admin");
  revalidatePath(`/admin/bookings/${bookingId}`);
  return { ok: true };
}

export async function markNoShow(bookingId: string, reason: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Confirmed") return { ok: false, error: "Only Confirmed bookings can be marked no-show." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: "Cancelled",
      cancelledAt: new Date(),
      cancellationReason: `No-show: ${reason || "customer did not arrive"}`,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.no_show",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status },
    after: { status: "Cancelled", reason },
  });

  revalidatePath("/admin/pickups");
  revalidatePath("/admin");
  return { ok: true };
}
