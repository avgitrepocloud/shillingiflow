-- Owner control room. Every function refuses anyone but the owner signed in with two-step verification.
begin;
create table if not exists public.admin_notes(id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade, note text not null check (length(note) between 1 and 2000),
  created_at timestamptz not null default now());
create table if not exists public.admin_log(id bigint generated always as identity primary key,
  action text not null, target text, created_at timestamptz not null default now());
alter table public.admin_notes enable row level security;
alter table public.admin_log enable row level security;
revoke all on public.admin_notes, public.admin_log from anon, authenticated;

create or replace function public.admin_check() returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_owner(), false) or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'Owner sign-in with two-step verification is required.' using errcode = '42501';
  end if;
end $$;

create or replace function public.admin_users()
returns table(id uuid, email text, joined timestamptz, last_seen timestamptz, role text, status text, notes json)
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  return query select u.id, u.email::text, u.created_at, u.last_sign_in_at, a.role::text, a.status::text,
    (select coalesce(json_agg(json_build_object('note', n.note, 'at', n.created_at) order by n.id desc), '[]') from public.admin_notes n where n.user_id = u.id)
  from auth.users u left join public.approved_emails a on a.email = lower(u.email) order by u.created_at;
end $$;

create or replace function public.admin_set_paused(target uuid, paused boolean) returns void
language plpgsql security definer set search_path = public as $$
declare mail text;
begin
  perform public.admin_check();
  select lower(u.email) into mail from auth.users u where u.id = target;
  if mail is null or exists (select 1 from public.approved_emails a where a.email = mail and a.role::text = 'owner') then
    raise exception 'That account cannot be paused.';
  end if;
  if paused then update public.approved_emails set status = 'revoked' where email = mail;
  else update public.approved_emails set status = 'active' where email = mail; end if;
  update auth.users set banned_until = case when paused then now() + interval '100 years' end where id = target;
  if paused then delete from auth.sessions where user_id = target; end if;
  insert into public.admin_log(action, target) values (case when paused then 'paused' else 'resumed' end, mail);
end $$;

create or replace function public.admin_add_note(target uuid, body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_check();
  insert into public.admin_notes(user_id, note) values (target, trim(body));
  insert into public.admin_log(action, target) select 'note added', email from auth.users where id = target;
end $$;

revoke all on function public.admin_check(), public.admin_users(), public.admin_set_paused(uuid, boolean), public.admin_add_note(uuid, text) from public, anon;
grant execute on function public.admin_users(), public.admin_set_paused(uuid, boolean), public.admin_add_note(uuid, text) to authenticated;
notify pgrst, 'reload schema';
commit;
