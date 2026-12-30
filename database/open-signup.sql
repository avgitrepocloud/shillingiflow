-- Anyone who signs up may use the app. Paused people stay paused.
create or replace function public.approve_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into approved_emails(email, role, status) values (lower(new.email), 'admin', 'active') on conflict (email) do nothing;
  return new;
end $$;
revoke all on function public.approve_new_user() from public, anon, authenticated;
drop trigger if exists approve_new_user on auth.users;
create trigger approve_new_user after insert on auth.users for each row execute function public.approve_new_user();
