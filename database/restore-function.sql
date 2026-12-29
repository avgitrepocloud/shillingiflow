-- Restores a user's own backup in one all-or-nothing step. Safe to run more than once.
create or replace function public.restore_my_data(payload jsonb)
returns void language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  -- Parents come before the records that point to them.
  ins text[] := array['accounts','categories','category_learnings','tags','budgets','goals','goal_contributions',
    'debts','debt_payments','clients','projects','invoices','invoice_items','invoice_payments','recurring_rules',
    'equipment','equipment_maintenance','savings_accounts','transactions','savings_ledger'];
  t text; cols text; i int;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  foreach t in array ins || array['profiles'] loop
    if jsonb_typeof(payload -> t) is distinct from 'array' then
      raise exception 'This backup is incomplete or from an older version (missing %). Nothing was changed.', t;
    end if;
  end loop;

  -- Remove what is there now, children first.
  -- Unlink savings entries first, or deleting them trips over their linked transaction.
  update public.savings_ledger set linked_transaction_id = null where user_id = uid;
  for i in reverse array_length(ins, 1) .. 1 loop
    execute format('delete from public.%I where user_id = $1', ins[i]) using uid;
  end loop;

  foreach t in array ins loop
    if jsonb_array_length(payload -> t) = 0 then continue; end if;

    -- Recording an invoice payment creates an income entry automatically.
    -- Remove those, because the backup already holds the real entries.
    if t = 'transactions' then
      delete from public.transactions where user_id = uid;
    end if;

    select string_agg(quote_ident(column_name), ',') into cols
      from information_schema.columns
     where table_schema = 'public' and table_name = t and (payload -> t -> 0) ? column_name;

    execute format(
      'insert into public.%1$I (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I,
         (select jsonb_agg(r || jsonb_build_object(''user_id'', $1)) from jsonb_array_elements($2) r))',
      t, cols) using uid, payload -> t;
  end loop;

  -- Put back saved totals that were recalculated while records were being added.
  update public.goals g set current_amount = b.current_amount, status = b.status
    from jsonb_populate_recordset(null::public.goals, payload -> 'goals') b where g.id = b.id and g.user_id = uid;
  update public.debts d set current_balance = b.current_balance, status = b.status
    from jsonb_populate_recordset(null::public.debts, payload -> 'debts') b where d.id = b.id and d.user_id = uid;
  update public.invoices v set amount_paid = b.amount_paid, status = b.status
    from jsonb_populate_recordset(null::public.invoices, payload -> 'invoices') b where v.id = b.id and v.user_id = uid;

  -- Personal settings.
  update public.profiles p set display_name = b.display_name, currency = b.currency,
      active_workspace = b.active_workspace, auto_lock_minutes = b.auto_lock_minutes
    from jsonb_populate_recordset(null::public.profiles, payload -> 'profiles') b where p.id = uid;
end $$;

revoke all on function public.restore_my_data(jsonb) from public, anon;
grant execute on function public.restore_my_data(jsonb) to authenticated;
notify pgrst, 'reload schema';
