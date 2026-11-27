-- Catch-up migration: these columns were added to the live DB via Supabase SQL
-- Editor before Prisma migrations became the source of truth. IF NOT EXISTS
-- makes this safe to re-run and safe if the columns already exist.

ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "depositPaidAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "paymentDueAt" TIMESTAMP(3);
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT NOT NULL DEFAULT 'unpaid';
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "savedPaymentMethodId" TEXT;
CREATE INDEX IF NOT EXISTS "Booking_paymentDueAt_idx" ON "Booking"("paymentDueAt");
