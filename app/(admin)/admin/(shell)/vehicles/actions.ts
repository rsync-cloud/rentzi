"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { vehicleInputSchema, dollarsToCents } from "@/lib/validations/vehicle";
import { makeVehicleSlug } from "@/lib/slug";
import { writeAuditLog } from "@/lib/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function revalidateVehicle(slug: string, categorySlug: string) {
  revalidatePath("/");
  revalidatePath("/fleet");
  revalidatePath(`/fleet/${categorySlug}`);
  revalidatePath(`/fleet/${categorySlug}/${slug}`);
  revalidatePath("/admin/vehicles");
}

function centsToNum(v: string | number | undefined): number | undefined {
  return dollarsToCents(v);
}

async function parseAndValidate(input: Record<string, unknown>) {
  const raw = {
    ...input,
    dailyRate: centsToNum(input.dailyRate as string),
    weekendRate: centsToNum(input.weekendRate as string),
    weeklyRate: centsToNum(input.weeklyRate as string),
    monthlyRate: centsToNum(input.monthlyRate as string),
    deposit: centsToNum(input.deposit as string),
    purchasePrice: centsToNum(input.purchasePrice as string),
    currentValue: centsToNum(input.currentValue as string),
  };
  return vehicleInputSchema.safeParse(raw);
}

async function recordInitialExpenseIfPresent(
  vehicleId: string,
  rego: string,
  userId: string,
  rawAmount: unknown,
  rawNotes: unknown,
) {
  const cents = centsToNum(rawAmount as string | number | undefined);
  if (!cents || cents <= 0) return;
  const notes = typeof rawNotes === "string" && rawNotes.trim() ? rawNotes.trim() : "Initial vehicle expense";
  const expense = await prisma.vehicleExpense.create({
    data: {
      vehicleId,
      category: "General / Setup",
      amountCents: cents,
      notes,
      incurredAt: new Date(),
    },
  });
  await writeAuditLog({
    userId,
    action: "vehicle_expense_added",
    entity: "Vehicle",
    entityId: vehicleId,
    after: {
      expenseId: expense.id,
      rego,
      category: "General / Setup",
      amountCents: cents,
      notes,
    },
  });
}

export async function createVehicle(input: Record<string, unknown>): Promise<
  { ok: true; id: string } | { ok: false; error: string }
> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: auth.reason === "mfa_required" ? "MFA verification required. Please refresh and try again." : "Unauthorized." };
  const user = auth.user;

  const parsed = await parseAndValidate(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const activeRego = await prisma.vehicle.findFirst({
    where: { rego: d.rego, archived: false },
  });
  if (activeRego) return { ok: false, error: `An active vehicle with rego ${d.rego} already exists.` };

  const slug = makeVehicleSlug(d.make, d.model, d.year, d.rego);
  const activeSlug = await prisma.vehicle.findFirst({
    where: { slug, archived: false },
  });
  if (activeSlug) return { ok: false, error: `Slug ${slug} conflicts with an active vehicle.` };

  const cat = await prisma.vehicleCategory.findUnique({ where: { id: d.categoryId } });
  if (!cat) return { ok: false, error: "Category not found." };

  const created = await prisma.vehicle.create({
    data: {
      rego: d.rego,
      vin: d.vin || null,
      chassisNumber: d.chassisNumber || null,
      slug,
      make: d.make,
      model: d.model,
      year: d.year,
      categoryId: d.categoryId,
      type: d.type,
      colour: d.colour || null,
      seats: d.seats,
      doors: d.doors,
      transmission: d.transmission,
      fuelType: d.fuelType,
      locationId: d.locationId,
      status: d.status,
      dailyRate: d.dailyRate,
      weekendRate: d.weekendRate ?? null,
      weeklyRate: d.weeklyRate ?? null,
      monthlyRate: d.monthlyRate ?? null,
      deposit: d.deposit,
      oneWayEligible: d.oneWayEligible,
      insuranceTiers: d.insuranceTierIds,
      extras: d.extraIds,
      photos: d.photos,
      description: d.description || null,
      features: d.features,
      odometer: d.odometer,
      fuelLevel: d.fuelLevel,
      wofExpiry: new Date(d.wofExpiry),
      regoExpiry: new Date(d.regoExpiry),
      serviceDueDate: new Date(d.serviceDueDate),
      serviceDueOdometer: d.serviceDueOdometer ?? null,
      inspectionExpiry: d.inspectionExpiry ? new Date(d.inspectionExpiry) : null,
      purchaseDate: d.purchaseDate ? new Date(d.purchaseDate) : null,
      purchasePrice: d.purchasePrice ?? null,
      currentValue: d.currentValue ?? null,
      internalNotes: d.internalNotes || null,
    },
  });

  await writeAuditLog({
    userId: user.id,
    action: "vehicle.create",
    entity: "Vehicle",
    entityId: created.id,
    after: created,
  });

  await recordInitialExpenseIfPresent(created.id, created.rego, user.id, input.initialExpenseAmount, input.initialExpenseNotes);
  revalidateVehicle(slug, cat.slug);
  return { ok: true, id: created.id };
}

export async function updateVehicle(
  id: string,
  input: Record<string, unknown>,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: auth.reason === "mfa_required" ? "MFA verification required. Please refresh and try again." : "Unauthorized." };
  const user = auth.user;

  const before = await prisma.vehicle.findUnique({ where: { id }, include: { category: true } });
  if (!before) return { ok: false, error: "Vehicle not found." };

  const parsed = await parseAndValidate(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  let newSlug = before.slug;
  const identityChanged = d.rego !== before.rego || d.make !== before.make || d.model !== before.model || d.year !== before.year;
  if (identityChanged) {
    newSlug = makeVehicleSlug(d.make, d.model, d.year, d.rego);
    const clash = await prisma.vehicle.findFirst({
      where: { slug: newSlug, archived: false, NOT: { id } },
    });
    if (clash) return { ok: false, error: `Slug ${newSlug} already exists on an active vehicle.` };
  }
  if (d.rego !== before.rego) {
    const clash = await prisma.vehicle.findFirst({
      where: { rego: d.rego, archived: false, NOT: { id } },
    });
    if (clash) return { ok: false, error: `Rego ${d.rego} already exists on an active vehicle.` };
  }

  const updated = await prisma.vehicle.update({
    where: { id },
    data: {
      rego: d.rego,
      vin: d.vin || null,
      chassisNumber: d.chassisNumber || null,
      slug: newSlug,
      make: d.make,
      model: d.model,
      year: d.year,
      categoryId: d.categoryId,
      type: d.type,
      colour: d.colour || null,
      seats: d.seats,
      doors: d.doors,
      transmission: d.transmission,
      fuelType: d.fuelType,
      locationId: d.locationId,
      status: d.status,
      dailyRate: d.dailyRate,
      weekendRate: d.weekendRate ?? null,
      weeklyRate: d.weeklyRate ?? null,
      monthlyRate: d.monthlyRate ?? null,
      deposit: d.deposit,
      oneWayEligible: d.oneWayEligible,
      insuranceTiers: d.insuranceTierIds,
      extras: d.extraIds,
      photos: d.photos,
      description: d.description || null,
      features: d.features,
      odometer: d.odometer,
      fuelLevel: d.fuelLevel,
      wofExpiry: new Date(d.wofExpiry),
      regoExpiry: new Date(d.regoExpiry),
      serviceDueDate: new Date(d.serviceDueDate),
      serviceDueOdometer: d.serviceDueOdometer ?? null,
      inspectionExpiry: d.inspectionExpiry ? new Date(d.inspectionExpiry) : null,
      purchaseDate: d.purchaseDate ? new Date(d.purchaseDate) : null,
      purchasePrice: d.purchasePrice ?? null,
      currentValue: d.currentValue ?? null,
      internalNotes: d.internalNotes || null,
    },
  });

  await writeAuditLog({
    userId: user.id,
    action: "vehicle.update",
    entity: "Vehicle",
    entityId: id,
    before,
    after: updated,
  });

  await recordInitialExpenseIfPresent(id, updated.rego, user.id, input.initialExpenseAmount, input.initialExpenseNotes);
  revalidateVehicle(newSlug, before.category.slug);
  return { ok: true, id };
}

export async function archiveVehicle(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: auth.reason === "mfa_required" ? "MFA verification required. Please refresh and try again." : "Unauthorized." };
  const user = auth.user;
  const v = await prisma.vehicle.findUnique({ where: { id }, include: { category: true } });
  if (!v) return { ok: false, error: "Not found." };
  const updated = await prisma.vehicle.update({ where: { id }, data: { archived: true } });
  await writeAuditLog({ userId: user.id, action: "vehicle.archive", entity: "Vehicle", entityId: id, before: v, after: updated });
  revalidateVehicle(v.slug, v.category.slug);
  return { ok: true };
}

export async function unarchiveVehicle(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: auth.reason === "mfa_required" ? "MFA verification required. Please refresh and try again." : "Unauthorized." };
  const user = auth.user;
  const v = await prisma.vehicle.findUnique({ where: { id }, include: { category: true } });
  if (!v) return { ok: false, error: "Not found." };

  const conflict = await prisma.vehicle.findFirst({
    where: { rego: v.rego, archived: false, NOT: { id } },
  });
  if (conflict) {
    return {
      ok: false,
      error: `Cannot unarchive: an active vehicle already has rego ${v.rego}. Edit its rego first.`,
    };
  }

  const updated = await prisma.vehicle.update({ where: { id }, data: { archived: false } });
  await writeAuditLog({ userId: user.id, action: "vehicle.unarchive", entity: "Vehicle", entityId: id, before: v, after: updated });
  revalidateVehicle(v.slug, v.category.slug);
  return { ok: true };
}

export async function requestUploadUrls(
  rego: string,
  files: { name: string; size: number; type: string }[],
): Promise<{
  ok: true;
  urls: { signedUrl: string; path: string; publicUrl: string }[];
} | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: auth.reason === "mfa_required" ? "MFA verification required. Please refresh and try again." : "Unauthorized." };
  const user = auth.user;

  const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
  for (const f of files) {
    if (!ALLOWED.includes(f.type)) return { ok: false, error: `Unsupported type: ${f.type}` };
    if (f.size > 10 * 1024 * 1024) return { ok: false, error: `${f.name} exceeds 10 MB` };
  }

  const admin = createSupabaseAdminClient();
  const base = rego.trim().toUpperCase() || "UNKNOWN";
  const stamp = Date.now();

  const urls = await Promise.all(
    files.map(async (f, i) => {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `vehicles/${base}-${stamp}-${i}.${ext}`;
      const { data, error } = await admin.storage.from("vehicles").createSignedUploadUrl(path);
      if (error || !data) throw new Error(error?.message ?? "Sign failed");
      const publicUrl = admin.storage.from("vehicles").getPublicUrl(path).data.publicUrl;
      return { signedUrl: data.signedUrl, path, publicUrl };
    }),
  );

  return { ok: true, urls };
}


export async function addVehicleExpense(input: {
  vehicleId: string;
  category: string;
  amountCents: number;
  notes?: string;
  incurredAt?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) {
    return {
      ok: false,
      error: auth.reason === "mfa_required" ? "MFA verification required. Please refresh and try again." : "Unauthorized.",
    };
  }

  const category = input.category.trim();
  if (!category) return { ok: false, error: "Expense category is required." };
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    return { ok: false, error: "Enter a valid positive amount." };
  }

  const vehicle = await prisma.vehicle.findUnique({ where: { id: input.vehicleId } });
  if (!vehicle) return { ok: false, error: "Vehicle not found." };

  const incurredDate = input.incurredAt ? new Date(input.incurredAt) : new Date();
  const expense = await prisma.vehicleExpense.create({
    data: {
      vehicleId: vehicle.id,
      category,
      amountCents: input.amountCents,
      notes: input.notes?.trim() || null,
      incurredAt: Number.isNaN(incurredDate.getTime()) ? new Date() : incurredDate,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "vehicle_expense_added",
    entity: "Vehicle",
    entityId: vehicle.id,
    after: {
      expenseId: expense.id,
      rego: vehicle.rego,
      category,
      amountCents: input.amountCents,
    },
  });

  revalidatePath(`/admin/vehicles/${vehicle.id}`);
  revalidatePath("/admin/vehicles");
  return { ok: true };
}
