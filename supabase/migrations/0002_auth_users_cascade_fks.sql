-- Foreign keys tying public.Profile to auth.users with cascade deletes.
-- Prevents orphan Profiles when a user is removed via Supabase dashboard.
--
-- Idempotent: uses DROP IF EXISTS so this migration can run against both
-- fresh databases (where Prisma may have created the FKs with RESTRICT) and
-- databases where it's already been applied.

-- Profile.id -> auth.users.id (Prisma does not create this FK because
-- auth.users is not a Prisma model, so no DROP needed)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'Profile_id_fkey'
      and conrelid = 'public."Profile"'::regclass
  ) then
    alter table public."Profile"
      add constraint "Profile_id_fkey"
      foreign key (id) references auth.users(id) on delete cascade;
  end if;
end$$;

-- StaffProfile.userId -> Profile.id: DROP then ADD as CASCADE
alter table public."StaffProfile"
  drop constraint if exists "StaffProfile_userId_fkey";
alter table public."StaffProfile"
  add constraint "StaffProfile_userId_fkey"
  foreign key ("userId") references public."Profile"(id) on delete cascade;

-- Notification.userId -> Profile.id: DROP then ADD as CASCADE
alter table public."Notification"
  drop constraint if exists "Notification_userId_fkey";
alter table public."Notification"
  add constraint "Notification_userId_fkey"
  foreign key ("userId") references public."Profile"(id) on delete cascade;

-- AuditLog.userId -> Profile.id: SET NULL (survives user deletion, §11)
alter table public."AuditLog"
  drop constraint if exists "AuditLog_userId_fkey";
alter table public."AuditLog"
  add constraint "AuditLog_userId_fkey"
  foreign key ("userId") references public."Profile"(id) on delete set null;
