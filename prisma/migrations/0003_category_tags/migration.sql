-- Create CategoryTag and VehicleCategoryTag tables (D1 / SQLite compatible)
CREATE TABLE IF NOT EXISTS "CategoryTag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "bgColor" TEXT NOT NULL DEFAULT '#0B3048',
    "textColor" TEXT NOT NULL DEFAULT '#FFFFFF',
    "badgeClass" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "CategoryTag_key_key" ON "CategoryTag"("key");
CREATE INDEX IF NOT EXISTS "CategoryTag_active_sortOrder_idx" ON "CategoryTag"("active", "sortOrder");

CREATE TABLE IF NOT EXISTS "VehicleCategoryTag" (
    "categoryId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("categoryId", "tagId"),
    CONSTRAINT "VehicleCategoryTag_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "VehicleCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "VehicleCategoryTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "CategoryTag"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "VehicleCategoryTag_tagId_idx" ON "VehicleCategoryTag"("tagId");

-- Seed existing preset tags (backward compatible with lib/category-tags.ts)
INSERT OR IGNORE INTO "CategoryTag" ("id", "key", "label", "bgColor", "textColor", "badgeClass", "sortOrder", "active") VALUES
    ('tag_premium', 'PREMIUM', 'PREMIUM', '#0B3048', '#FFFFFF', 'bg-[#0B3048] text-white', 1, true),
    ('tag_most_popular', 'MOST POPULAR', 'MOST POPULAR', '#DC2626', '#FFFFFF', 'bg-red-600 text-white', 2, true),
    ('tag_fuel_efficient', 'FUEL EFFICIENT', 'FUEL EFFICIENT', '#059669', '#FFFFFF', 'bg-emerald-600 text-white', 3, true),
    ('tag_best_value', 'BEST VALUE', 'BEST VALUE', '#FBBF24', '#0B3048', 'bg-amber-400 text-[#0B3048]', 4, true),
    ('tag_7_plus_seats', '7+ SEATS', '7+ SEATS', '#9333EA', '#FFFFFF', 'bg-purple-600 text-white', 5, true);
