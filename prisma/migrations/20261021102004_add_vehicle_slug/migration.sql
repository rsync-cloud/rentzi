-- Add nullable slug column first
ALTER TABLE "Vehicle" ADD COLUMN "slug" TEXT;

-- Backfill from existing data: make-model-year-rego, lowercased, kebab-cased
UPDATE "Vehicle"
SET "slug" = LOWER(
  REGEXP_REPLACE(
    make || '-' || model || '-' || year::text || '-' || LOWER(rego),
    '[^a-z0-9]+', '-', 'g'
  )
);

-- Now enforce non-null and unique
ALTER TABLE "Vehicle" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "Vehicle_slug_key" ON "Vehicle"("slug");