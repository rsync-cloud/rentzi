-- Rego and slug unique among ACTIVE vehicles only.
-- Archived vehicles retain their values for historical integrity
-- but do not block re-use when a car is sold and the plate transferred.

DROP INDEX IF EXISTS "Vehicle_rego_key";
DROP INDEX IF EXISTS "Vehicle_slug_key";

CREATE UNIQUE INDEX "Vehicle_rego_active_key"
  ON "Vehicle" ("rego")
  WHERE archived = false;

CREATE UNIQUE INDEX "Vehicle_slug_active_key"
  ON "Vehicle" ("slug")
  WHERE archived = false;
