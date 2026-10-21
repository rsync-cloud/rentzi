-- Fix backfill: LOWER must run BEFORE the regex strip.
UPDATE "Vehicle"
SET "slug" = TRIM(
  BOTH '-' FROM
  REGEXP_REPLACE(
    LOWER(make || '-' || model || '-' || year::text || '-' || rego),
    '[^a-z0-9]+', '-', 'g'
  )
);
