-- Reconciles manual cascade FK changes applied via Supabase SQL Editor.
ALTER TABLE "StaffProfile" DROP CONSTRAINT IF EXISTS "StaffProfile_userId_fkey";
ALTER TABLE "StaffProfile" ADD CONSTRAINT "StaffProfile_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "Profile"("id") ON DELETE CASCADE;

ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_userId_fkey";
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "Profile"("id") ON DELETE CASCADE;
