begin;
create table if not exists public.site_settings(key text primary key check (key in ('privacy','terms','legal_version','copyright','announcement')),
  value text not null check (length(value) <= 60000), updated_at timestamptz not null default now());
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
drop policy if exists "public content" on public.site_settings;
create policy "public content" on public.site_settings for select to anon, authenticated using (true);
create or replace function public.site_set(p_key text, p_value text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  if trim(p_value) = '' then delete from site_settings where key = p_key;
  else insert into site_settings(key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value, updated_at = now();
  end if;
  insert into admin_log(action, target) values ('changed content', p_key);
end $$;
revoke all on function public.site_set(text,text) from public, anon;
grant execute on function public.site_set(text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
