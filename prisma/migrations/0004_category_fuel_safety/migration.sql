-- Add optional fuelAverage and fiveStarSafety fields to VehicleCategory (D1 / SQLite compatible)
ALTER TABLE "VehicleCategory" ADD COLUMN "fuelAverage" TEXT;
ALTER TABLE "VehicleCategory" ADD COLUMN "fiveStarSafety" BOOLEAN NOT NULL DEFAULT false;
