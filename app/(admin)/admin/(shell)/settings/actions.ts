"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";
import { asciiHyphen } from "@/lib/utils";

const hoursSchema = z.record(
  z.string(),
  z.record(
    z.enum(["mon","tue","wed","thu","fri","sat","sun"]),
    z.tuple([z.string().regex(/^\d{2}:\d{2}$/), z.string().regex(/^\d{2}:\d{2}$/)]),
  ),
);

export async function saveBusinessSettingsAction(input: {
  businessHours: Record<string, unknown>;
  outOfHoursFeeCents: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsedHours = hoursSchema.safeParse(input.businessHours);
  if (!parsedHours.success) {
    return { ok: false, error: "Invalid business hours format." };
  }
  if (!Number.isInteger(input.outOfHoursFeeCents) || input.outOfHoursFeeCents < 0) {
    return { ok: false, error: "Fee must be a non-negative integer (in cents)." };
  }

  const [beforeHours, beforeFee] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "businessHours" } }),
    prisma.setting.findUnique({ where: { key: "outOfHoursFee" } }),
  ]);

  await prisma.$transaction([
    prisma.setting.upsert({
      where: { key: "businessHours" },
      update: { valueJson: parsedHours.data as unknown as object },
      create: { key: "businessHours", valueJson: parsedHours.data as unknown as object },
    }),
    prisma.setting.upsert({
      where: { key: "outOfHoursFee" },
      update: { valueJson: { amountCents: input.outOfHoursFeeCents } },
      create: { key: "outOfHoursFee", valueJson: { amountCents: input.outOfHoursFeeCents } },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.business_hours_update",
    entity: "Setting",
    entityId: "businessHours",
    before: { hours: beforeHours?.valueJson, fee: beforeFee?.valueJson },
    after: { hours: parsedHours.data, fee: { amountCents: input.outOfHoursFeeCents } },
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function saveBusinessHoursAction(input: {
  businessHours: Record<string, unknown>;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = hoursSchema.safeParse(input.businessHours);
  if (!parsed.success) return { ok: false, error: "Invalid business hours format." };

  const before = await prisma.setting.findUnique({ where: { key: "businessHours" } });

  await prisma.setting.upsert({
    where: { key: "businessHours" },
    update: { valueJson: parsed.data as unknown as object },
    create: { key: "businessHours", valueJson: parsed.data as unknown as object },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.business_hours_update",
    entity: "Setting",
    entityId: "businessHours",
    before: { hours: before?.valueJson },
    after: { hours: parsed.data },
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function saveOutOfHoursFeeAction(input: {
  amountCents: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  if (!Number.isInteger(input.amountCents) || input.amountCents < 0) {
    return { ok: false, error: "Fee must be a non-negative integer (in cents)." };
  }

  const before = await prisma.setting.findUnique({ where: { key: "outOfHoursFee" } });

  await prisma.setting.upsert({
    where: { key: "outOfHoursFee" },
    update: { valueJson: { amountCents: input.amountCents } },
    create: { key: "outOfHoursFee", valueJson: { amountCents: input.amountCents } },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.ooh_fee_update",
    entity: "Setting",
    entityId: "outOfHoursFee",
    before: { fee: before?.valueJson },
    after: { fee: { amountCents: input.amountCents } },
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

// ── Phase 9b-2: Business info + policy settings ──

const businessInfoSchema = z.object({
  name: z.string().trim().max(120),
  gstNumber: z.string().trim().max(40),
  email: z.string().trim().max(254).refine(
    (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    { message: "Contact email is not valid" },
  ),
  phone: z.string().trim().max(20),
  ownerEmail: z.string().trim().max(254).refine(
    (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    { message: "Owner email is not valid" },
  ),
  gstRate: z.number().min(0).max(0.5),
});

export async function saveBusinessInfoAction(input: {
  name: string;
  gstNumber: string;
  email: string;
  phone: string;
  ownerEmail: string;
  gstRate: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = businessInfoSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const [beforeBusiness, beforeTax] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "business" } }),
    prisma.setting.findUnique({ where: { key: "tax" } }),
  ]);

  const businessValue = {
    name: d.name,
    gstNumber: d.gstNumber,
    email: d.email,
    phone: d.phone,
    ownerEmail: d.ownerEmail,
  };

  await prisma.$transaction([
    prisma.setting.upsert({
      where: { key: "business" },
      update: { valueJson: businessValue },
      create: { key: "business", valueJson: businessValue },
    }),
    prisma.setting.upsert({
      where: { key: "tax" },
      update: { valueJson: { gstRate: d.gstRate } },
      create: { key: "tax", valueJson: { gstRate: d.gstRate } },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.business_info_update",
    entity: "Setting",
    entityId: "business",
    before: { business: beforeBusiness?.valueJson, tax: beforeTax?.valueJson },
    after: { business: businessValue, tax: { gstRate: d.gstRate } },
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

const policySchema = z.object({
  tiers: z
    .array(
      z.object({
        minHoursBefore: z.number().int().min(0).max(8760),
        refundPercent: z.number().int().min(0).max(100),
        label: z
          .string()
          .trim()
          .max(80)
          .transform(asciiHyphen)
          .optional()
          .default(""),
      }),
    )
    .length(3, "Exactly 3 cancellation tiers are required"),
  quoteValidityDays: z.number().int().min(1).max(90),
});

export async function savePolicySettingsAction(input: {
  tiers: { minHoursBefore: number; refundPercent: number; label: string }[];
  quoteValidityDays: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = policySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  // Validate: tiers must be sorted descending by minHoursBefore
  for (let i = 1; i < d.tiers.length; i++) {
    if (d.tiers[i].minHoursBefore >= d.tiers[i - 1].minHoursBefore) {
      return {
        ok: false,
        error: "Tiers must be ordered with the highest hours-before first (48, then 24, then 0).",
      };
    }
  }

  // Validate: refund percentages must be non-increasing (100, then 50, then 0)
  for (let i = 1; i < d.tiers.length; i++) {
    if (d.tiers[i].refundPercent > d.tiers[i - 1].refundPercent) {
      return {
        ok: false,
        error: "Refund % must decrease or stay equal as hours-before decreases.",
      };
    }
  }

  const [beforePolicy, beforeQuote] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "cancellationPolicy" } }),
    prisma.setting.findUnique({ where: { key: "quoteValidityDays" } }),
  ]);

  // Auto-fill labels server-side so any code still reading .label gets a sensible value
  const enrichedTiers = d.tiers.map((t, i) => {
    if (t.label) return t;
    const prev = d.tiers[i - 1];
    if (t.minHoursBefore === 0) {
      return { ...t, label: prev ? `Under ${prev.minHoursBefore} hours before pickup` : `Under 24 hours before pickup` };
    }
    if (prev) return { ...t, label: `${t.minHoursBefore} to ${prev.minHoursBefore} hours before pickup` };
    return { ...t, label: `${t.minHoursBefore} or more hours before pickup` };
  });

  await prisma.$transaction([
    prisma.setting.upsert({
      where: { key: "cancellationPolicy" },
      update: { valueJson: { tiers: enrichedTiers } },
      create: { key: "cancellationPolicy", valueJson: { tiers: enrichedTiers } },
    }),
    prisma.setting.upsert({
      where: { key: "quoteValidityDays" },
      update: { valueJson: { days: d.quoteValidityDays } },
      create: { key: "quoteValidityDays", valueJson: { days: d.quoteValidityDays } },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.policy_update",
    entity: "Setting",
    entityId: "cancellationPolicy",
    before: { policy: beforePolicy?.valueJson, quote: beforeQuote?.valueJson },
    after: { policy: { tiers: enrichedTiers }, quote: { days: d.quoteValidityDays } },
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

// -- Phase 9b-3: SMS settings --

import { SMS_TEMPLATE_VARS } from "@/lib/sms";

const smsSchema = z.object({
  pickupEnabled: z.boolean(),
  pickupHoursBefore: z.number().int().min(1).max(72),
  pickupTemplate: z.string().trim().min(10).max(320),
  returnEnabled: z.boolean(),
  returnHoursBefore: z.number().int().min(1).max(72),
  returnTemplate: z.string().trim().min(10).max(320),
});

function validateTemplateVars(template: string): string[] {
  const matches = template.matchAll(/\{(\w+)\}/g);
  const unknown: string[] = [];
  for (const m of matches) {
    if (!SMS_TEMPLATE_VARS.includes(m[1] as any)) {
      unknown.push(m[1]);
    }
  }
  return unknown;
}

export async function saveSmsSettingsAction(input: {
  pickupEnabled: boolean;
  pickupHoursBefore: number;
  pickupTemplate: string;
  returnEnabled: boolean;
  returnHoursBefore: number;
  returnTemplate: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = smsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const pickupUnknown = validateTemplateVars(d.pickupTemplate);
  if (pickupUnknown.length > 0) {
    return { ok: false, error: `Pickup template has unknown vars: {${pickupUnknown.join("}, {")}}` };
  }
  const returnUnknown = validateTemplateVars(d.returnTemplate);
  if (returnUnknown.length > 0) {
    return { ok: false, error: `Return template has unknown vars: {${returnUnknown.join("}, {")}}` };
  }

  const before = await prisma.setting.findUnique({ where: { key: "smsSettings" } });

  await prisma.setting.upsert({
    where: { key: "smsSettings" },
    update: { valueJson: d },
    create: { key: "smsSettings", valueJson: d },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.sms_update",
    entity: "Setting",
    entityId: "smsSettings",
    before: before?.valueJson,
    after: d,
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function saveHeroCategoriesAction(
  slugs: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const cleaned = Array.from(
    new Set((Array.isArray(slugs) ? slugs : []).map((s) => String(s).trim()).filter(Boolean)),
  ).slice(0, 2);

  const before = await prisma.setting.findUnique({ where: { key: "heroCategorySlugs" } });

  await prisma.setting.upsert({
    where: { key: "heroCategorySlugs" },
    update: { valueJson: cleaned },
    create: { key: "heroCategorySlugs", valueJson: cleaned },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.hero_categories_update",
    entity: "Setting",
    entityId: "heroCategorySlugs",
    before: before?.valueJson,
    after: cleaned,
  });

  revalidateTag("settings");
  revalidatePath("/");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function saveHeroAndFeaturedCategoriesAction(input: {
  heroSlugs: string[];
  featuredSlugs: string[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const heroSlugs = Array.from(
    new Set((Array.isArray(input?.heroSlugs) ? input.heroSlugs : []).map((s) => String(s).trim()).filter(Boolean)),
  ).slice(0, 2);

  const featuredSlugs = Array.from(
    new Set(
      (Array.isArray(input?.featuredSlugs) ? input.featuredSlugs : [])
        .map((s) => String(s).trim())
        .filter(Boolean),
    ),
  ).slice(0, 5);

  const [beforeHero, beforeFeatured] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "heroCategorySlugs" } }),
    prisma.setting.findUnique({ where: { key: "featuredCategorySlugs" } }),
  ]);

  await Promise.all([
    prisma.setting.upsert({
      where: { key: "heroCategorySlugs" },
      update: { valueJson: heroSlugs },
      create: { key: "heroCategorySlugs", valueJson: heroSlugs },
    }),
    prisma.setting.upsert({
      where: { key: "featuredCategorySlugs" },
      update: { valueJson: featuredSlugs },
      create: { key: "featuredCategorySlugs", valueJson: featuredSlugs },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.hero_featured_categories_update",
    entity: "Setting",
    entityId: "heroCategorySlugs",
    before: { heroCategorySlugs: beforeHero?.valueJson, featuredCategorySlugs: beforeFeatured?.valueJson },
    after: { heroCategorySlugs: heroSlugs, featuredCategorySlugs: featuredSlugs },
  });

  revalidateTag("settings");
  revalidatePath("/");
  revalidatePath("/admin/settings");
  return { ok: true };
}
