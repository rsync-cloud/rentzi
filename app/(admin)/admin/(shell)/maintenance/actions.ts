"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";
import { nzDateTimeToUtc } from "@/lib/nz-time";

const expirySchema = z.object({
  wofExpiry: z.string().optional().or(z.literal("")),
  regoExpiry: z.string().optional().or(z.literal("")),
  serviceDueDate: z.string().optional().or(z.literal("")),
  serviceDueOdometer: z.coerce.number().int().min(0).optional(),
  inspectionExpiry: z.string().optional().or(z.literal("")),
  odometer: z.coerce.number().int().min(0),
});

export async function updateVehicleExpiries(
  vehicleId: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const parsed = expirySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const before = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  if (!before) return { ok: false, error: "Vehicle not found." };

  await prisma.vehicle.update({
    where: { id: vehicleId },
    data: {
      wofExpiry: d.wofExpiry ? new Date(d.wofExpiry) : null,
      regoExpiry: d.regoExpiry ? new Date(d.regoExpiry) : null,
      serviceDueDate: d.serviceDueDate ? new Date(d.serviceDueDate) : null,
      serviceDueOdometer: d.serviceDueOdometer ?? null,
      inspectionExpiry: d.inspectionExpiry ? new Date(d.inspectionExpiry) : null,
      odometer: d.odometer,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "vehicle.expiry_update",
    entity: "Vehicle",
    entityId: vehicleId,
    before: {
      wofExpiry: before.wofExpiry,
      regoExpiry: before.regoExpiry,
      serviceDueDate: before.serviceDueDate,
      odometer: before.odometer,
    },
    after: d,
  });

  revalidatePath("/admin/maintenance");
  revalidatePath(`/admin/maintenance/${vehicleId}`);
  return { ok: true };
}

const serviceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date required"),
  odometer: z.coerce.number().int().min(0),
  type: z.enum(["Service", "Repair", "Inspection", "WOF", "Rego", "Other"]),
  cost: z.coerce.number().int().min(0).optional().default(0),
  provider: z.string().trim().max(120).optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  newExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function addServiceRecord(
  vehicleId: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  if (!vehicle) return { ok: false, error: "Vehicle not found." };

  await prisma.maintenanceRecord.create({
    data: {
      vehicleId,
      date: new Date(d.date),
      odometer: d.odometer,
      type: d.type,
      cost: d.cost,
      provider: d.provider || null,
      notes: d.notes || null,
    },
  });

  // Optional vehicle update: odometer always bumps if higher,
  // plus the relevant expiry if the user provided a new date.
  const vehicleUpdate: Record<string, unknown> = {};
  if (d.odometer > vehicle.odometer) vehicleUpdate.odometer = d.odometer;

  if (d.newExpiryDate) {
    const newDate = new Date(d.newExpiryDate);
    if (d.type === "WOF") vehicleUpdate.wofExpiry = newDate;
    else if (d.type === "Rego") vehicleUpdate.regoExpiry = newDate;
    else if (d.type === "Inspection") vehicleUpdate.inspectionExpiry = newDate;
    else if (d.type === "Service") vehicleUpdate.serviceDueDate = newDate;
  }

  if (Object.keys(vehicleUpdate).length > 0) {
    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: vehicleUpdate,
    });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "vehicle.add_service_record",
    entity: "Vehicle",
    entityId: vehicleId,
    after: {
      type: d.type,
      date: d.date,
      cost: d.cost,
      odometer: d.odometer,
      newExpiryDate: d.newExpiryDate || null,
      updatedVehicleFields: Object.keys(vehicleUpdate),
    },
  });

  revalidatePath(`/admin/maintenance/${vehicleId}`);
  revalidatePath("/admin/maintenance");
  revalidatePath(`/admin/vehicles/${vehicleId}`);
  return { ok: true };
}

const blockSchema = z.object({
  startDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).default("00:00"),
  endDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).default("23:59"),
  reason: z.string().trim().min(1, "Reason required").max(200),
});

export async function addVehicleBlock(
  vehicleId: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const parsed = blockSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const start = nzDateTimeToUtc(d.startDateIso, d.startTime);
  const end = nzDateTimeToUtc(d.endDateIso, d.endTime);
  if (end <= start) {
    return { ok: false, error: "End date/time must be after start date/time." };
  }

  // Safety: reject if any existing booking overlaps this block.
  // Without this check, staff could create a block during a live rental or
  // a confirmed upcoming booking, leaving the vehicle in an inconsistent state
  // (blocked but still booked).
  const conflictingBookings = await prisma.booking.findMany({
    where: {
      vehicleId,
      status: { notIn: ["Cancelled", "Closed"] },
      AND: [
        { pickupDate: { lt: end } },
        { returnDate: { gt: start } },
      ],
    },
    select: { reference: true, pickupDate: true, returnDate: true, status: true },
    orderBy: { pickupDate: "asc" },
  });

  if (conflictingBookings.length > 0) {
    const fmt = (dt: Date) =>
      new Intl.DateTimeFormat("en-NZ", {
        timeZone: "Pacific/Auckland",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(dt);
    const list = conflictingBookings
      .map((c) => `${c.reference} (${c.status}) ${fmt(c.pickupDate)} → ${fmt(c.returnDate)}`)
      .join("; ");
    return {
      ok: false,
      error:
        `Cannot block: ${conflictingBookings.length} booking` +
        `${conflictingBookings.length === 1 ? "" : "s"} overlap these dates. ` +
        `Cancel or reallocate them first, then block. Conflicts: ${list}`,
    };
  }

  const block = await prisma.vehicleBlock.create({
    data: {
      vehicleId,
      startDate: start,
      endDate: end,
      reason: d.reason,
      createdBy: auth.user.email,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "vehicle.add_block",
    entity: "Vehicle",
    entityId: vehicleId,
    after: { blockId: block.id, start: d.startDateIso, end: d.endDateIso, reason: d.reason },
  });

  revalidatePath("/admin/maintenance");
  revalidatePath(`/admin/maintenance/${vehicleId}`);
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function removeVehicleBlock(
  blockId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const block = await prisma.vehicleBlock.findUnique({ where: { id: blockId } });
  if (!block) return { ok: false, error: "Block not found." };

  await prisma.vehicleBlock.delete({ where: { id: blockId } });

  await writeAuditLog({
    userId: auth.user.id,
    action: "vehicle.remove_block",
    entity: "Vehicle",
    entityId: block.vehicleId,
    before: { blockId, reason: block.reason },
  });

  revalidatePath("/admin/maintenance");
  revalidatePath(`/admin/maintenance/${block.vehicleId}`);
  revalidatePath("/admin/calendar");
  return { ok: true };
}

const damageSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date required"),
  odometer: z.coerce.number().int().min(0),
  cost: z.coerce.number().int().min(0).optional().default(0),
  provider: z.string().trim().max(120).optional().or(z.literal("")),
  notes: z.string().trim().min(1, "Damage description required").max(1000),
  photoUrls: z.string().trim().max(2000).optional().or(z.literal("")),
});

export async function addDamageRecord(
  vehicleId: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const parsed = damageSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  if (!vehicle) return { ok: false, error: "Vehicle not found." };

  const photos = (d.photoUrls || "")
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const combinedNotes =
    photos.length > 0
      ? `${d.notes}\nPhotos: ${photos.join(", ")}`
      : d.notes;

  await prisma.maintenanceRecord.create({
    data: {
      vehicleId,
      date: new Date(d.date),
      odometer: d.odometer,
      type: "Damage",
      cost: d.cost,
      provider: d.provider || null,
      invoiceUrl: photos[0] || null,
      notes: combinedNotes,
    },
  });

  if (d.odometer > vehicle.odometer) {
    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { odometer: d.odometer },
    });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "vehicle.add_damage_record",
    entity: "Vehicle",
    entityId: vehicleId,
    after: {
      date: d.date,
      odometer: d.odometer,
      cost: d.cost,
      provider: d.provider || null,
      notes: d.notes,
      photos,
    },
  });

  revalidatePath(`/admin/maintenance/${vehicleId}`);
  revalidatePath("/admin/maintenance");
  revalidatePath(`/admin/vehicles/${vehicleId}`);
  return { ok: true };
}
