begin;
create table if not exists public.prices(pack text check (pack in ('personal','business','both')), months int check (months in (1,6,12)),
  kes numeric check (kes > 0), usd numeric check (usd > 0), primary key (pack, months));
-- auto = a sale for everyone. Otherwise people type the code (e.g. a content creator's).
create table if not exists public.offers(code text primary key check (code ~ '^[A-Z0-9]{3,12}$'), label text not null default '', percent int not null check (percent between 1 and 90),
  ends date, max_uses int check (max_uses > 0), auto boolean not null default false, active boolean not null default true);
create table if not exists public.offer_claims(user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null references public.offers(code) on delete cascade, created_at timestamptz not null default now());
alter table public.prices enable row level security; alter table public.offers enable row level security; alter table public.offer_claims enable row level security;
revoke all on public.prices, public.offers, public.offer_claims from anon, authenticated;

create or replace function public.pricing() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('prices', (select coalesce(json_agg(p), '[]') from prices p),
    'offer', (select row_to_json(x) from (select code, label, percent from offers o where active and (ends is null or ends >= current_date)
       and (auto or code = (select code from offer_claims where user_id = auth.uid())) order by percent desc limit 1) x)) $$;

create or replace function public.claim_offer(p_code text) returns boolean language plpgsql security definer set search_path = public as $$
declare o offers; c text := upper(trim(p_code));
begin
  if auth.uid() is null then return false; end if;
  select * into o from offers where code = c and not auto for update;
  if o.code is null then return false; end if;
  if not o.active or o.ends < current_date or (o.max_uses is not null and (select count(*) from offer_claims where code = c and user_id <> auth.uid()) >= o.max_uses) then
    raise exception 'That code is no longer available.';
  end if;
  insert into offer_claims(user_id, code) values (auth.uid(), c) on conflict (user_id) do update set code = excluded.code;
  return true;
end $$;

create or replace function public.crm_pricing() returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  return json_build_object('prices', (select coalesce(json_agg(p), '[]') from prices p),
    'offers', (select coalesce(json_agg(x), '[]') from (select o.*, (select count(*) from offer_claims c where c.code = o.code) as uses from offers o order by o.code) x));
end $$;
create or replace function public.crm_set_price(p_pack text, p_months int, p_kes numeric, p_usd numeric) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  insert into prices values (p_pack, p_months, p_kes, p_usd) on conflict (pack, months) do update set kes = excluded.kes, usd = excluded.usd;
  insert into admin_log(action, target) values ('price changed', p_pack || ' ' || p_months);
end $$;
create or replace function public.crm_save_offer(p_code text, p_label text, p_percent int, p_ends date, p_max int, p_auto boolean, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  insert into offers values (upper(trim(p_code)), trim(p_label), p_percent, p_ends, p_max, p_auto, p_active)
    on conflict (code) do update set label = excluded.label, percent = excluded.percent, ends = excluded.ends, max_uses = excluded.max_uses, auto = excluded.auto, active = excluded.active;
  insert into admin_log(action, target) values ('offer saved', upper(trim(p_code)));
end $$;
revoke all on function public.pricing(), public.claim_offer(text), public.crm_pricing(), public.crm_set_price(text,int,numeric,numeric), public.crm_save_offer(text,text,int,date,int,boolean,boolean) from public, anon;
grant execute on function public.pricing(), public.claim_offer(text), public.crm_pricing(), public.crm_set_price(text,int,numeric,numeric), public.crm_save_offer(text,text,int,date,int,boolean,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
