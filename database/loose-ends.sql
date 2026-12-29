-- 1) Lets a savings entry be deleted.  2) Removing a user removes all their records.
-- Safe to run more than once.
begin;

drop trigger if exists savings_ledger_delete_trg on public.savings_ledger;
create trigger savings_ledger_delete_trg after delete on public.savings_ledger
  for each row execute function public.savings_ledger_cascade_delete();

do $$
declare
  t text;
  orphans bigint;
begin
  for t in
    select c.table_name from information_schema.columns c
     where c.table_schema = 'public' and c.column_name = 'user_id'
       and not exists (select 1 from pg_constraint k
                        where k.conrelid = format('public.%I', c.table_name)::regclass
                          and k.contype = 'f' and k.confrelid = 'auth.users'::regclass)
     order by 1
  loop
    execute format('select count(*) from public.%I x where x.user_id is not null
                     and not exists (select 1 from auth.users u where u.id = x.user_id)', t) into orphans;
    if orphans > 0 then
      raise exception '% has % records with no owner. Nothing was changed.', t, orphans;
    end if;
    execute format('alter table public.%I add constraint %I foreign key (user_id) references auth.users(id) on delete cascade', t, t || '_owner_fk');
  end loop;
end $$;

commit;

select count(distinct conrelid) as tables_tied_to_their_owner
  from pg_constraint
 where contype = 'f' and confrelid = 'auth.users'::regclass and connamespace = 'public'::regnamespace;
