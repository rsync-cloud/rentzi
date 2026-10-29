-- Enable Row Level Security on every public table.
-- Without this, anyone with the anon key (published in the browser) can
-- read/write any row directly via the Supabase REST API.
--
-- Prisma uses the `prisma` DB user, which has BYPASSRLS, so all server-side
-- queries continue to work unaffected. Only anon-key direct REST calls are
-- restricted.

alter table "Profile"           enable row level security;
alter table "Customer"          enable row level security;
alter table "StaffProfile"      enable row level security;
alter table "Location"          enable row level security;
alter table "VehicleCategory"   enable row level security;
alter table "Vehicle"           enable row level security;
alter table "VehicleBlock"      enable row level security;
alter table "Booking"           enable row level security;
alter table "BookingItem"       enable row level security;
alter table "Payment"           enable row level security;
alter table "Refund"            enable row level security;
alter table "Invoice"           enable row level security;
alter table "InsuranceTier"     enable row level security;
alter table "Extra"             enable row level security;
alter table "PromoCode"         enable row level security;
alter table "PromoRedemption"   enable row level security;
alter table "DiscountRule"      enable row level security;
alter table "Lead"              enable row level security;
alter table "Review"            enable row level security;
alter table "MaintenanceRecord" enable row level security;
alter table "ComplianceRecord"  enable row level security;
alter table "Notification"      enable row level security;
alter table "AuditLog"          enable row level security;
alter table "EmailTemplate"     enable row level security;
alter table "Setting"           enable row level security;
alter table "Quote"             enable row level security;
alter table "StripeEvent"       enable row level security;

-- Policy: a signed-in user can read their own Profile row.
-- No write policies = anon + authenticated cannot INSERT/UPDATE/DELETE.
-- Only the service_role (Supabase server-side) and prisma user (Prisma) bypass.
create policy "Profile_read_own" on "Profile"
  for select using (id = auth.uid());

-- Policy: a signed-in user can read/update their own Customer row.
create policy "Customer_read_own" on "Customer"
  for select using ("userId" = auth.uid());
create policy "Customer_update_own" on "Customer"
  for update using ("userId" = auth.uid())
  with check ("userId" = auth.uid());

-- Policy: user can read bookings linked to their Customer row.
create policy "Booking_read_own" on "Booking"
  for select using (
    "customerId" in (select id from "Customer" where "userId" = auth.uid())
  );

-- Policy: user can read their own notifications.
create policy "Notification_read_own" on "Notification"
  for select using ("userId" = auth.uid());

-- No policies on any other table.
-- This means: DENY ALL for anon + authenticated.
-- Server-side Prisma (bypassrls user) is unaffected.
