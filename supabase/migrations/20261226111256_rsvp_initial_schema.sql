-- Birthday RSVP: public guests may submit/update only with a private bearer key.
-- Admin access is a separate allowlist checked by PostgreSQL RLS and server routes.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_extension_schema text;
begin
  select n.nspname into v_extension_schema
  from pg_catalog.pg_extension as e
  join pg_catalog.pg_namespace as n on n.oid = e.extnamespace
  where e.extname = 'pgcrypto';

  if v_extension_schema is distinct from 'extensions' then
    execute 'alter extension pgcrypto set schema extensions';
  end if;
end;
$$;

create schema if not exists private;

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null check (char_length(btrim(guest_name)) between 2 and 80),
  attending boolean not null,
  email text null check (email is null or char_length(email) <= 254),
  note text null check (note is null or char_length(note) <= 500),
  edit_key_hash bytea not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rsvps_created_at_desc_idx on public.rsvps (created_at desc);
create index if not exists rsvps_attending_idx on public.rsvps (attending);

create table if not exists public.rsvp_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.rsvps enable row level security;
alter table public.rsvp_admins enable row level security;

revoke all on table public.rsvps from anon, authenticated;
revoke all on table public.rsvp_admins from anon, authenticated;
grant select, update, delete on table public.rsvps to authenticated;
grant select on table public.rsvp_admins to authenticated;

create or replace function private.is_rsvp_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.rsvp_admins as admins
    where admins.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_rsvp_admin() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_rsvp_admin() to authenticated;

create policy "admins can read their own allowlist row"
on public.rsvp_admins
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "only admins can view responses"
on public.rsvps
for select
to authenticated
using ((select private.is_rsvp_admin()));

create policy "only admins can update responses"
on public.rsvps
for update
to authenticated
using ((select private.is_rsvp_admin()))
with check ((select private.is_rsvp_admin()));

create policy "only admins can delete responses"
on public.rsvps
for delete
to authenticated
using ((select private.is_rsvp_admin()));

-- The private functions are not in an API-exposed schema. Public RPC wrappers below
-- are SECURITY INVOKER and can only call these narrowly-scoped functions.
grant usage on schema private to anon, authenticated;

create or replace function private.save_guest_rsvp(
  p_guest_name text,
  p_attending boolean,
  p_email text,
  p_note text,
  p_edit_key text,
  p_is_update boolean
)
returns table (rsvp_id uuid, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_hash bytea;
begin
  if p_guest_name is null or char_length(btrim(p_guest_name)) < 2 or char_length(btrim(p_guest_name)) > 80 then
    raise exception 'INVALID_NAME' using errcode = '22023';
  end if;
  if p_attending is null then
    raise exception 'INVALID_ATTENDANCE' using errcode = '22023';
  end if;
  if p_email is not null and char_length(p_email) > 254 then
    raise exception 'INVALID_EMAIL' using errcode = '22023';
  end if;
  if p_note is not null and char_length(p_note) > 500 then
    raise exception 'INVALID_NOTE' using errcode = '22023';
  end if;
  if p_edit_key is null or char_length(p_edit_key) < 40 or char_length(p_edit_key) > 64 then
    raise exception 'INVALID_EDIT_KEY' using errcode = '22023';
  end if;

  v_hash := extensions.digest(p_edit_key, 'sha256');

  if p_is_update then
    update public.rsvps as r
      set guest_name = btrim(p_guest_name),
          attending = p_attending,
          email = nullif(btrim(coalesce(p_email, '')), ''),
          note = nullif(btrim(coalesce(p_note, '')), ''),
          updated_at = now()
      where r.edit_key_hash = v_hash
      returning r.id into v_id;

    if v_id is null then
      raise exception 'RSVP_NOT_FOUND' using errcode = 'P0001';
    end if;
  else
    insert into public.rsvps (guest_name, attending, email, note, edit_key_hash)
      values (
        btrim(p_guest_name),
        p_attending,
        nullif(btrim(coalesce(p_email, '')), ''),
        nullif(btrim(coalesce(p_note, '')), ''),
        v_hash
      )
      returning id into v_id;
  end if;

  return query select v_id, now();
end;
$$;

create or replace function private.lookup_guest_rsvp(p_edit_key text)
returns table (
  guest_name text,
  attending boolean,
  email text,
  note text
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.guest_name, r.attending, r.email, r.note
  from public.rsvps as r
  where p_edit_key is not null
    and char_length(p_edit_key) between 40 and 64
    and r.edit_key_hash = extensions.digest(p_edit_key, 'sha256')
  limit 1;
$$;

revoke all on function private.save_guest_rsvp(text, boolean, text, text, text, boolean) from public, anon, authenticated;
revoke all on function private.lookup_guest_rsvp(text) from public, anon, authenticated;
grant execute on function private.save_guest_rsvp(text, boolean, text, text, text, boolean) to anon, authenticated;
grant execute on function private.lookup_guest_rsvp(text) to anon, authenticated;

create or replace function public.save_guest_rsvp(
  p_guest_name text,
  p_attending boolean,
  p_email text,
  p_note text,
  p_edit_key text,
  p_is_update boolean
)
returns table (rsvp_id uuid, updated_at timestamptz)
language sql
security invoker
set search_path = ''
as $$
  select * from private.save_guest_rsvp(
    p_guest_name, p_attending, p_email, p_note, p_edit_key, p_is_update
  );
$$;

create or replace function public.lookup_guest_rsvp(p_edit_key text)
returns table (
  guest_name text,
  attending boolean,
  email text,
  note text
)
language sql
security invoker
set search_path = ''
as $$
  select * from private.lookup_guest_rsvp(p_edit_key);
$$;

revoke all on function public.save_guest_rsvp(text, boolean, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.lookup_guest_rsvp(text) from public, anon, authenticated;
grant execute on function public.save_guest_rsvp(text, boolean, text, text, text, boolean) to anon, authenticated;
grant execute on function public.lookup_guest_rsvp(text) to anon, authenticated;

comment on table public.rsvps is 'Private RSVP responses. Only allowlisted hosts can read or manage rows; guests use opaque edit keys through narrowly-scoped RPCs.';
comment on table public.rsvp_admins is 'Host allowlist. Add auth.users IDs manually after creating host accounts.';
