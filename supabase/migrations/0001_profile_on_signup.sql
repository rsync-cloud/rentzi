-- Auto-create a Profile row whenever a new user signs up via Supabase Auth.
-- Role defaults to 'customer'. Promote to 'staff'/'manager'/'super_admin' via /admin/staff.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public."Profile" (id, email, role, "createdAt", "updatedAt")
  values (new.id, coalesce(new.email, ''), 'customer', now(), now())
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
