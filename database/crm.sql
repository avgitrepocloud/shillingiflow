begin;
create table if not exists public.crm_contacts(id uuid primary key default gen_random_uuid(), email text unique not null check (email = lower(email)),
  name text not null default '', phone text not null default '', stage text not null default 'lead'
  check (stage in ('lead','invited','trial','active','paying','at risk','lost')), created_at timestamptz not null default now());
create table if not exists public.crm_activity(id bigint generated always as identity primary key,
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  kind text not null check (kind in ('note','call','whatsapp','email','task','issue')),
  body text not null check (length(body) between 1 and 2000), due date, done boolean not null default false, created_at timestamptz not null default now());
alter table public.crm_contacts enable row level security; alter table public.crm_activity enable row level security;
revoke all on public.crm_contacts, public.crm_activity from anon, authenticated;

create or replace function public.crm_data() returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  insert into crm_contacts(email, stage) select lower(email), 'active' from auth.users where email is not null on conflict (email) do nothing;
  return json_build_object(
    'contacts', (select coalesce(json_agg(x order by x.created_at desc), '[]') from (
       select c.*, u.id as user_id, u.created_at as joined, u.last_sign_in_at as last_seen, a.status as access, a.role,
         (select count(*) from transactions t where t.user_id = u.id) as entries
       from crm_contacts c left join auth.users u on lower(u.email) = c.email left join approved_emails a on a.email = c.email) x),
    'activity', (select coalesce(json_agg(y order by y.id desc), '[]') from crm_activity y));
end $$;

create or replace function public.crm_save(p_email text, p_name text, p_phone text, p_stage text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  insert into crm_contacts(email, name, phone, stage) values (lower(trim(p_email)), trim(p_name), trim(p_phone), p_stage)
    on conflict (email) do update set name = excluded.name, phone = excluded.phone, stage = excluded.stage;
end $$;

create or replace function public.crm_log(p_contact uuid, p_kind text, p_body text, p_due date) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  insert into crm_activity(contact_id, kind, body, due) values (p_contact, p_kind, trim(p_body), p_due);
end $$;

create or replace function public.crm_done(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  update crm_activity set done = not done where id = p_id;
end $$;

revoke all on function public.crm_data(), public.crm_save(text,text,text,text), public.crm_log(uuid,text,text,date), public.crm_done(bigint) from public, anon;
grant execute on function public.crm_data(), public.crm_save(text,text,text,text), public.crm_log(uuid,text,text,date), public.crm_done(bigint) to authenticated;
notify pgrst, 'reload schema';
commit;
