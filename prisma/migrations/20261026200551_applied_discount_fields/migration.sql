-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "appliedDiscountAmount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "appliedDiscountKind" TEXT,
ADD COLUMN     "appliedDiscountLabel" TEXT;
