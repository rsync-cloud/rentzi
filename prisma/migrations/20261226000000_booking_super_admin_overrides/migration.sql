ALTER TABLE "Booking" ADD COLUMN "originalVehicleId" TEXT;
ALTER TABLE "Booking" ADD COLUMN "originalDailyRate" INTEGER;
ALTER TABLE "Booking" ADD COLUMN "originalBaseAmount" INTEGER;
ALTER TABLE "Booking" ADD COLUMN "priceOverrideEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Booking" ADD COLUMN "priceOverrideReason" TEXT;
ALTER TABLE "Booking" ADD COLUMN "priceOverriddenAt" DATETIME;
ALTER TABLE "Booking" ADD COLUMN "priceOverriddenBy" TEXT;
