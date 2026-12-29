-- If an account has two-step verification, a password alone can no longer read or change anything.
begin;
create or replace function public.mfa_ok() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status::text = 'verified')
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and rowsecurity loop
    execute format('drop policy if exists "require second step" on public.%I', t);
    execute format('create policy "require second step" on public.%I as restrictive for all to authenticated
      using ((select public.mfa_ok())) with check ((select public.mfa_ok()))', t);
  end loop;
end $$;
commit;

-- A health check of your own account.
select u.email, a.role, a.status,
  (select count(*) from auth.mfa_factors f where f.user_id = u.id and f.status::text = 'verified') as two_step_devices
from auth.users u left join public.approved_emails a on a.email = lower(u.email);
