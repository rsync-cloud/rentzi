CREATE TABLE IF NOT EXISTS "VehicleCategoryLocation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "categoryId" TEXT NOT NULL,
  "locationId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VehicleCategoryLocation_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "VehicleCategory" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "VehicleCategoryLocation_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "VehicleCategoryLocation_categoryId_locationId_key" ON "VehicleCategoryLocation"("categoryId", "locationId");
CREATE INDEX IF NOT EXISTS "VehicleCategoryLocation_locationId_idx" ON "VehicleCategoryLocation"("locationId");

-- Backfill 1: inherit locations from any non-archived vehicles in each category
INSERT OR IGNORE INTO "VehicleCategoryLocation" ("id", "categoryId", "locationId")
SELECT
  lower(hex(randomblob(12))),
  v."categoryId",
  v."locationId"
FROM "Vehicle" v
INNER JOIN "Location" l ON l."id" = v."locationId"
WHERE v."archived" = 0 AND l."active" = 1;

-- Backfill 2: assign all active locations to categories that still have 0 assigned locations
INSERT OR IGNORE INTO "VehicleCategoryLocation" ("id", "categoryId", "locationId")
SELECT
  lower(hex(randomblob(12))),
  vc."id",
  l."id"
FROM "VehicleCategory" vc
CROSS JOIN "Location" l
WHERE l."active" = 1
  AND NOT EXISTS (
    SELECT 1 FROM "VehicleCategoryLocation" vcl WHERE vcl."categoryId" = vc."id"
  );
