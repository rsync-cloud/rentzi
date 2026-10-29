"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";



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
