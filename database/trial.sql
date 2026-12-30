begin;
create table if not exists public.subscriptions(user_id uuid primary key references auth.users(id) on delete cascade,
  trial_ends timestamptz not null default now() + interval '7 days', paid_until timestamptz, pack text check (pack in ('personal','business','both')), exempt boolean not null default false);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
-- Everyone who already has an account stays free.
insert into public.subscriptions(user_id, exempt) select id, true from auth.users on conflict do nothing;

create or replace function public.start_trial() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into subscriptions(user_id) values (new.id) on conflict do nothing; return new; end $$;
drop trigger if exists start_trial on auth.users;
create trigger start_trial after insert on auth.users for each row execute function public.start_trial();

create or replace function public.has_access(who uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select exempt or greatest(trial_ends, paid_until) > now() from subscriptions where user_id = who), false) $$;

create or replace function public.require_access() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_access(auth.uid()) then
    raise exception 'Your free trial has ended. You can still view and download your data.' using errcode = '42501';
  end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['accounts','categories','category_learnings','tags','budgets','goals','goal_contributions','debts','debt_payments','clients','projects','invoices','invoice_items','invoice_payments','recurring_rules','equipment','equipment_maintenance','savings_accounts','transactions','savings_ledger'] loop
    execute format('drop trigger if exists require_access on public.%I', t);
    execute format('create trigger require_access before insert or update on public.%I for each row execute function public.require_access()', t);
  end loop;
end $$;

create or replace function public.my_access() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('exempt', exempt, 'ends', greatest(trial_ends, paid_until), 'paid', paid_until is not null) from subscriptions where user_id = auth.uid() $$;

create or replace function public.crm_subscriptions() returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  return (select coalesce(json_object_agg(user_id, json_build_object('exempt', exempt, 'ends', greatest(trial_ends, paid_until))), '{}') from subscriptions);
end $$;
create or replace function public.crm_free_days(target uuid, days int) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  if days not between 1 and 365 then raise exception 'Choose 1 to 365 days.'; end if;
  update subscriptions set trial_ends = greatest(now(), trial_ends, paid_until) + make_interval(days => days) where user_id = target;
  insert into admin_log(action, target) values (days || ' free days', target::text);
end $$;
revoke all on function public.start_trial(), public.require_access(), public.has_access(uuid), public.my_access(), public.crm_subscriptions(), public.crm_free_days(uuid,int) from public, anon, authenticated;
grant execute on function public.my_access(), public.crm_subscriptions(), public.crm_free_days(uuid,int) to authenticated;
notify pgrst, 'reload schema';
commit;
