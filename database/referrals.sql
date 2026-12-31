begin;
create table if not exists public.referral_codes(user_id uuid primary key references auth.users(id) on delete cascade, code text unique not null);
create table if not exists public.referrals(referred_id uuid primary key references auth.users(id) on delete cascade,
  referrer_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now());
alter table public.referral_codes enable row level security; alter table public.referrals enable row level security;
revoke all on public.referral_codes, public.referrals from anon, authenticated;

create or replace function public.my_referral() returns json language plpgsql security definer set search_path = public as $$
declare c text; uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  select code into c from referral_codes where user_id = uid;
  while c is null loop
    -- 4 letters and 2 numbers in a random order (no look-alikes such as O/0 or I/1)
    select string_agg(ch, '' order by random()) into c from (
      (select substr('ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 24)::int, 1) ch from generate_series(1,4))
      union all (select substr('23456789', 1 + floor(random() * 8)::int, 1) from generate_series(1,2))) x;
    insert into referral_codes values (uid, c) on conflict do nothing;
    select code into c from referral_codes where user_id = uid;
  end loop;
  return json_build_object('code', c,
    'used', (select count(*) from referrals where referrer_id = uid),
    'can_redeem', not exists (select 1 from referrals where referred_id = uid)
      and exists (select 1 from auth.users where id = uid and created_at > now() - interval '3 days'));
end $$;

create or replace function public.redeem_code(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); friend uuid;
begin
  if not exists (select 1 from auth.users where id = uid and email_confirmed_at is not null and created_at > now() - interval '3 days') then
    raise exception 'Codes are for new accounts only.';
  end if;
  select user_id into friend from referral_codes where code = upper(trim(p_code)) for update;
  if friend is null or friend = uid then raise exception 'That code is not valid.'; end if;
  if exists (select 1 from referrals where referred_id = uid) then raise exception 'You have already used a code.'; end if;
  if (select count(*) from referrals where referrer_id = friend) >= 5 then raise exception 'That code has reached its limit.'; end if;
  insert into referrals(referred_id, referrer_id) values (uid, friend);
  update subscriptions set
    paid_until = case when paid_until > now() then paid_until + interval '7 days' else paid_until end,
    trial_ends = case when paid_until > now() then trial_ends else greatest(now(), trial_ends) + interval '7 days' end
  where user_id = friend and not exempt;
end $$;
revoke all on function public.my_referral(), public.redeem_code(text) from public, anon;
grant execute on function public.my_referral(), public.redeem_code(text) to authenticated;
notify pgrst, 'reload schema';
commit;
