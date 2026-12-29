-- Stops any record from pointing at another person's record. Safe to run more than once.
begin;

create or replace function public.check_same_owner() returns trigger
language plpgsql security invoker set search_path = public as $$
declare
  linked text := to_jsonb(new) ->> tg_argv[0];
  ok boolean;
begin
  if linked is null then return new; end if;
  execute format('select exists (select 1 from public.%I where id = $1 and user_id = $2)', tg_argv[1])
    into ok using linked::uuid, new.user_id;
  if not ok then
    raise exception 'That linked record does not belong to this account (%.%)', tg_table_name, tg_argv[0]
      using errcode = '42501';
  end if;
  return new;
end $$;

do $$
declare
  l record;
  bad bigint;
  problems text := '';
begin
  for l in select * from (values
    ('categories','parent_id','categories'),
    ('transactions','account_id','accounts'),
    ('transactions','category_id','categories'),
    ('transactions','client_id','clients'),
    ('transactions','invoice_payment_id','invoice_payments'),
    ('transactions','project_id','projects'),
    ('transactions','recurring_rule_id','recurring_rules'),
    ('category_learnings','category_id','categories'),
    ('budgets','category_id','categories'),
    ('goals','category_id','categories'),
    ('goal_contributions','account_id','accounts'),
    ('goal_contributions','goal_id','goals'),
    ('debt_payments','debt_id','debts'),
    ('projects','client_id','clients'),
    ('invoices','client_id','clients'),
    ('invoices','project_id','projects'),
    ('invoice_items','invoice_id','invoices'),
    ('invoice_payments','account_id','accounts'),
    ('invoice_payments','invoice_id','invoices'),
    ('equipment','assigned_project_id','projects'),
    ('equipment_maintenance','equipment_id','equipment'),
    ('recurring_rules','account_id','accounts'),
    ('recurring_rules','category_id','categories'),
    ('savings_ledger','account_id','savings_accounts'),
    ('savings_ledger','linked_transaction_id','transactions')
  ) as v(child, col, parent)
  loop
    -- First check the records you already have.
    execute format('select count(*) from public.%I c join public.%I p on p.id = c.%I where p.user_id is distinct from c.user_id',
      l.child, l.parent, l.col) into bad;
    if bad > 0 then problems := problems || format(' %s.%s: %s;', l.child, l.col, bad); end if;

    execute format('drop trigger if exists %I on public.%I', 'same_owner_' || l.col, l.child);
    execute format('create trigger %I after insert or update of %I, user_id on public.%I for each row execute function public.check_same_owner(%L, %L)',
      'same_owner_' || l.col, l.col, l.child, l.col, l.parent);
  end loop;
  if problems <> '' then raise exception 'Existing records need attention, nothing was changed:%', problems; end if;
end $$;

commit;

select count(*) as ownership_checks_installed from pg_trigger where tgname like 'same\_owner\_%';
