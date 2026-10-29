-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "pickupFuelLevel" TEXT,
ADD COLUMN     "pickupInspectedAt" TIMESTAMP(3),
ADD COLUMN     "pickupInspectedBy" UUID,
ADD COLUMN     "pickupNotes" TEXT,
ADD COLUMN     "pickupOdometer" INTEGER,
ADD COLUMN     "pickupPhotoPaths" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "returnFuelLevel" TEXT,
ADD COLUMN     "returnInspectedAt" TIMESTAMP(3),
ADD COLUMN     "returnInspectedBy" UUID,
ADD COLUMN     "returnNotes" TEXT,
ADD COLUMN     "returnOdometer" INTEGER,
ADD COLUMN     "returnPhotoPaths" TEXT[] DEFAULT ARRAY[]::TEXT[];
