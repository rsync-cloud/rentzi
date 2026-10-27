-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "acceptanceIp" TEXT,
ADD COLUMN     "acceptanceUserAgent" TEXT,
ADD COLUMN     "acceptedCancellationAt" TIMESTAMP(3),
ADD COLUMN     "acceptedTermsAt" TIMESTAMP(3);
