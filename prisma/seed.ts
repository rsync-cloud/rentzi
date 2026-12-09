import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { locations } from "./fixtures/locations";
import { categories } from "./fixtures/categories";
import { insuranceTiers } from "./fixtures/insurance-tiers";
import { extras } from "./fixtures/extras";
import { vehicles } from "./fixtures/vehicles";
import { promoCodes } from "./fixtures/promocodes";
import { makeVehicleSlug } from "../lib/slug";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// ─────────────────────────────────────────────────────────────
// Production-grade guard: fail closed in production unless
// explicitly opted in.
// ─────────────────────────────────────────────────────────────
function guardEnvironment() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_FIXTURES !== "true") {
    console.error(
      "\nRefusing to run fixtures in production.\n" +
      "Set ALLOW_FIXTURES=true if you really mean it - but in production,\n" +
      "vehicles should be managed via /admin/vehicles, not the seed.\n",
    );
    process.exit(1);
  }
}

// ─────────────────────────────────────────────────────────────
// Distinguish created vs. existing by comparing timestamps.
// Prisma's upsert does not expose whether it created or updated.
// ─────────────────────────────────────────────────────────────
async function report<T extends { createdAt: Date; updatedAt: Date }>(
  verb: string,
  label: string,
  record: T,
  beforeMs: number,
) {
  // If createdAt was set during this run (within last second), it's a create.
  const created = record.createdAt.getTime() >= beforeMs;
  console.log(`${created ? "+" : "="} ${verb}: ${label}${created ? "" : " (exists)"}`);
}

async function main() {
  guardEnvironment();

  // ── Locations ────────────────────────────────────────────
  for (const data of locations) {
    const t = Date.now();
    const rec = await prisma.location.upsert({
      where: { name: data.name },
      update: {},
      create: data,
    });
    await report("Location", data.name, rec, t);
  }

  // ── Categories ───────────────────────────────────────────
  for (const data of categories) {
    const t = Date.now();
    const existingCat = await prisma.vehicleCategory.findUnique({ where: { slug: data.slug } });
    const rec = await prisma.vehicleCategory.upsert({
      where: { slug: data.slug },
      update: {
        name: data.name,
        description: data.description,
        vehicleType: data.vehicleType,
        seats: data.seats,
        doors: data.doors,
        luggageBags: data.luggageBags,
        transmission: data.transmission,
        fuelType: data.fuelType,
        driveType: data.driveType,
        defaultDailyRate: data.defaultDailyRate,
        ...(existingCat?.coverImage ? {} : { coverImage: data.coverImage }),
        ...(existingCat?.images?.length ? {} : { images: data.images }),
        oneWayEligible: data.oneWayEligible,
        features: data.features,
        active: data.active,
        sortOrder: data.sortOrder,
      },
      create: data,
    });
    await report("Category", data.name, rec, t);
  }

  // ── Insurance tiers ──────────────────────────────────────
  for (const data of insuranceTiers) {
    const t = Date.now();
    const rec = await prisma.insuranceTier.upsert({
      where: { name: data.name },
      update: {},
      create: data,
    });
    await report("InsuranceTier", data.name, rec, t);
  }

  // ── Extras ───────────────────────────────────────────────
  for (const data of extras) {
    const t = Date.now();
    const rec = await prisma.extra.upsert({
      where: { name: data.name },
      update: {},
      create: data,
    });
    await report("Extra", data.name, rec, t);
  }

  // ── Vehicles ─────────────────────────────────────────────
  const locByName = new Map(
    (await prisma.location.findMany()).map((l) => [l.name, l]),
  );
  const catBySlug = new Map(
    (await prisma.vehicleCategory.findMany()).map((c) => [c.slug, c]),
  );

  for (const v of vehicles) {
    const location = locByName.get(v.locationName);
    const category = catBySlug.get(v.categorySlug);
    if (!location || !category) {
      console.warn(`! Skipping ${v.rego}: location or category not found`);
      continue;
    }

    const t = Date.now();
    const existing = await prisma.vehicle.findFirst({
      where: { rego: v.rego, archived: false },
    });
    if (existing) {
      console.log(`= Vehicle: ${v.rego} ${v.make} ${v.model} (exists)`);
      continue;
    }
    const rec = await prisma.vehicle.create({
      data: {
        rego: v.rego,
        slug: makeVehicleSlug(v.make, v.model, v.year, v.rego),
        make: v.make, model: v.model, year: v.year,
        categoryId: category.id, type: v.type, colour: v.colour,
        seats: v.seats, doors: v.doors, transmission: v.transmission, fuelType: v.fuelType,
        locationId: location.id, status: "Available",
        dailyRate: v.dailyRate, weekendRate: v.weekendRate,
        weeklyRate: v.weeklyRate, monthlyRate: v.monthlyRate,
        deposit: v.deposit, oneWayEligible: v.oneWayEligible,
        insuranceTiers: [], extras: [],
        photos: v.photoUrls, features: v.features, description: v.description,
        odometer: 0, fuelLevel: "Full",
        internalNotes: "[FIXTURE]",
      },
    });
    await report("Vehicle", `${v.rego} ${v.make} ${v.model}`, rec, t);
  }

  console.log("\n✓ Fixtures applied.\n");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
