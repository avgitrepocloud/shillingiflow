begin;
create or replace function public.require_access() returns trigger language plpgsql security definer set search_path = public as $$
declare p text; w text := coalesce(to_jsonb(new) ->> 'workspace',
  case when tg_table_name in ('clients','projects','invoices','invoice_items','invoice_payments') then 'business' end);
begin
  if auth.uid() is null then return new; end if;
  if not public.has_access(auth.uid()) then
    raise exception 'Your free trial has ended. You can still view and download your data.' using errcode = '42501';
  end if;
  select pack into p from subscriptions where user_id = auth.uid() and not exempt and paid_until > now();
  if p in ('personal','business') and w in ('personal','business') and w <> p then
    raise exception 'The % side is not part of your pack.', w using errcode = '42501';
  end if;
  return new;
end $$;
create or replace function public.my_access() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('exempt', exempt, 'ends', greatest(trial_ends, paid_until), 'paid', coalesce(paid_until > now(), false), 'pack', pack)
  from subscriptions where user_id = auth.uid() $$;
-- Owner only: put an account into any state (for testing, or to fix a customer).
create or replace function public.crm_set_plan(target uuid, days int, new_pack text) returns void language plpgsql security definer set search_path = public as $$
declare until timestamptz := now() + make_interval(days => days) - interval '1 hour';
begin
  perform public.admin_check();
  if target = auth.uid() then raise exception 'Use another account, not your own.'; end if;
  update subscriptions set exempt = false, pack = new_pack,
    paid_until = case when new_pack is not null then until end,
    trial_ends = case when new_pack is null then until else now() - interval '1 day' end
  where user_id = target;
  insert into admin_log(action, target) values ('plan set: ' || coalesce(new_pack, 'trial') || ' ' || days || 'd', target::text);
end $$;
revoke all on function public.crm_set_plan(uuid,int,text) from public, anon;
grant execute on function public.crm_set_plan(uuid,int,text) to authenticated;
notify pgrst, 'reload schema';
commit;
