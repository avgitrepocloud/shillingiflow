begin;
create table if not exists public.recycle_bin(id bigint generated always as identity primary key, owner uuid, batch bigint not null default txid_current(),
  tbl text not null, data jsonb not null, deleted_at timestamptz not null default now());
alter table public.recycle_bin enable row level security; revoke all on public.recycle_bin from anon, authenticated;

create or replace function public.to_bin() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid := (to_jsonb(old) ->> 'user_id')::uuid;
begin
  if o is null or exists (select 1 from auth.users where id = o) then insert into recycle_bin(owner, tbl, data) values (o, tg_table_name, to_jsonb(old)); end if;
  return old;
end $$;
do $$ declare t text; begin
  foreach t in array array['accounts','categories','budgets','goals','goal_contributions','debts','debt_payments','clients','projects','invoices','invoice_items','invoice_payments','recurring_rules','equipment','equipment_maintenance','transactions','crm_contacts','crm_activity','offers','prices'] loop
    execute format('drop trigger if exists to_bin on public.%I', t);
    execute format('create trigger to_bin before delete on public.%I for each row execute function public.to_bin()', t);
  end loop;
end $$;

-- is_crm false: the person's own bin (including entries in Trash). true: the owner's CRM bin.
create or replace function public.bin_list(is_crm boolean) returns json language plpgsql security definer set search_path = public as $$
begin
  if is_crm then perform public.admin_check(); elsif auth.uid() is null or not public.mfa_ok() then return '[]'; end if;
  delete from recycle_bin where deleted_at < now() - interval '30 days';
  return (select coalesce(json_agg(x order by x.at desc), '[]') from (
    select batch::text as key, max(deleted_at) as at, string_agg(distinct tbl, ', ') as what, count(*) as n,
      max(coalesce(data->>'name', data->>'title', data->>'description', data->>'body', data->>'email', data->>'code')) as label
    from recycle_bin where case when is_crm then owner is null else owner = auth.uid() end group by batch
    union all
    select 'tx:' || id, deleted_at, 'transactions', 1, coalesce(description, type::text) || ' ' || amount
    from transactions where not is_crm and user_id = auth.uid() and deleted_at > now() - interval '30 days') x);
end $$;

create or replace function public.bin_restore(p_key text, is_crm boolean) returns void language plpgsql security definer set search_path = public as $$
declare t text; who uuid := case when is_crm then null else auth.uid() end;
begin
  if is_crm then perform public.admin_check(); elsif who is null or not public.mfa_ok() then raise exception 'Sign in first.'; end if;
  if p_key like 'tx:%' then
    update transactions set deleted_at = null where id = substr(p_key, 4)::uuid and user_id = who; return;
  end if;
  -- parents first
  foreach t in array array['crm_contacts','crm_activity','offers','prices','accounts','categories','budgets','goals','goal_contributions','debts','debt_payments','clients','projects','invoices','invoice_items','invoice_payments','recurring_rules','equipment','equipment_maintenance','transactions'] loop
    if t = 'transactions' then
      delete from transactions where user_id = who and invoice_payment_id in (select (data->>'id')::uuid from recycle_bin where batch = p_key::bigint and tbl = 'transactions' and owner = who and data->>'invoice_payment_id' is null);
    end if;
    execute format('insert into public.%I overriding system value select r.* from recycle_bin b, jsonb_populate_record(null::public.%I, b.data) r where b.batch = $1 and b.tbl = %L and b.owner is not distinct from $2 on conflict do nothing', t, t, t)
      using p_key::bigint, who;
  end loop;
  delete from recycle_bin where batch = p_key::bigint and owner is not distinct from who;
end $$;

create or replace function public.crm_delete(kind text, p_id text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  if kind = 'activity' then delete from crm_activity where id = p_id::bigint;
  elsif kind = 'contact' then delete from crm_contacts c where c.id = p_id::uuid and not exists (select 1 from auth.users u where lower(u.email) = c.email);
    if not found then raise exception 'This person has an account, so their record stays.'; end if;
  elsif kind = 'offer' then delete from offers where code = p_id;
  elsif kind = 'price' then delete from prices where pack = split_part(p_id, ':', 1) and months = split_part(p_id, ':', 2)::int;
  end if;
end $$;
revoke all on function public.to_bin(), public.bin_list(boolean), public.bin_restore(text,boolean), public.crm_delete(text,text) from public, anon, authenticated;
grant execute on function public.bin_list(boolean), public.bin_restore(text,boolean), public.crm_delete(text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
