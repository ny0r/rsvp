-- V1.2: one-time, per-guest invitation links.
-- Raw invitation tokens are never stored; only SHA-256 hashes are persisted.

create table if not exists public.rsvp_invitations (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  guest_name text not null
    check (pg_catalog.char_length(pg_catalog.btrim(guest_name)) between 2 and 80),
  token_hash text not null unique
    check (token_hash ~ '^[0-9a-f]{64}$'),
  max_party_size smallint not null default 1
    check (max_party_size between 1 and 10),
  created_at timestamptz not null default pg_catalog.now(),
  created_by uuid null references auth.users(id) on delete set null,
  redeemed_at timestamptz null,
  revoked_at timestamptz null,
  rsvp_id uuid null unique references public.rsvps(id) on delete set null
);

create index if not exists rsvp_invitations_created_at_desc_idx
  on public.rsvp_invitations (created_at desc);
create index if not exists rsvp_invitations_status_idx
  on public.rsvp_invitations (redeemed_at, revoked_at);

alter table public.rsvp_invitations enable row level security;
revoke all on table public.rsvp_invitations from public, anon, authenticated;
grant select, insert, update on table public.rsvp_invitations to authenticated;

drop policy if exists "authorized hosts can view invitations" on public.rsvp_invitations;
create policy "authorized hosts can view invitations"
on public.rsvp_invitations for select to authenticated
using ((select private.is_rsvp_admin()));

drop policy if exists "authorized hosts can create invitations" on public.rsvp_invitations;
create policy "authorized hosts can create invitations"
on public.rsvp_invitations for insert to authenticated
with check (
  (select private.is_rsvp_admin())
  and created_by = (select auth.uid())
);

drop policy if exists "authorized hosts can revoke unused invitations" on public.rsvp_invitations;
create policy "authorized hosts can revoke unused invitations"
on public.rsvp_invitations for update to authenticated
using ((select private.is_rsvp_admin()))
with check (
  (select private.is_rsvp_admin())
  and (redeemed_at is null or rsvp_id is not null)
);

comment on table public.rsvp_invitations is
  'Private one-time guest invitations. Stores only SHA-256 token hashes; raw tokens are returned once to an authorized host.';

create or replace function private.lookup_guest_invitation(p_token text)
returns table (
  guest_name text,
  max_party_size smallint,
  is_redeemed boolean,
  is_revoked boolean,
  attending boolean,
  party_size smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.guest_name,
    i.max_party_size,
    i.redeemed_at is not null,
    i.revoked_at is not null,
    r.attending,
    r.party_size
  from public.rsvp_invitations as i
  left join public.rsvps as r on r.id = i.rsvp_id
  where p_token is not null
    and pg_catalog.char_length(p_token) = 43
    and p_token ~ '^[A-Za-z0-9_-]{43}$'
    and i.token_hash = pg_catalog.encode(extensions.digest(p_token, 'sha256'), 'hex')
  limit 1;
$$;

revoke all on function private.lookup_guest_invitation(text) from public, anon, authenticated;
grant execute on function private.lookup_guest_invitation(text) to anon, authenticated;

create or replace function public.lookup_guest_invitation(p_token text)
returns table (
  guest_name text,
  max_party_size smallint,
  is_redeemed boolean,
  is_revoked boolean,
  attending boolean,
  party_size smallint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.lookup_guest_invitation(p_token);
$$;

revoke all on function public.lookup_guest_invitation(text) from public, anon, authenticated;
grant execute on function public.lookup_guest_invitation(text) to anon, authenticated;

create or replace function private.redeem_guest_invitation(
  p_token text,
  p_attending boolean,
  p_email text,
  p_note text,
  p_party_size integer
)
returns table (
  guest_name text,
  attending boolean,
  party_size smallint,
  rsvp_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation public.rsvp_invitations%rowtype;
  v_party_size smallint;
  v_rsvp_id uuid;
begin
  if p_token is null
    or pg_catalog.char_length(p_token) <> 43
    or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'INVITATION_INVALID' using errcode = '22023';
  end if;

  if p_attending is null then
    raise exception 'INVALID_ATTENDANCE' using errcode = '22023';
  end if;

  if p_email is null
    or pg_catalog.char_length(pg_catalog.btrim(p_email)) < 6
    or pg_catalog.char_length(pg_catalog.btrim(p_email)) > 254
    or pg_catalog.btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'INVALID_EMAIL' using errcode = '22023';
  end if;

  if p_note is null
    or pg_catalog.char_length(pg_catalog.btrim(p_note)) < 1
    or pg_catalog.char_length(pg_catalog.btrim(p_note)) > 500 then
    raise exception 'INVALID_NOTE' using errcode = '22023';
  end if;

  select i.*
    into v_invitation
  from public.rsvp_invitations as i
  where i.token_hash = pg_catalog.encode(extensions.digest(p_token, 'sha256'), 'hex')
  for update;

  if not found then
    raise exception 'INVITATION_INVALID' using errcode = '22023';
  end if;

  if v_invitation.revoked_at is not null then
    raise exception 'INVITATION_REVOKED' using errcode = '22023';
  end if;

  if v_invitation.redeemed_at is not null then
    raise exception 'INVITATION_ALREADY_REDEEMED' using errcode = '23505';
  end if;

  if p_attending then
    if p_party_size is null
      or p_party_size < 1
      or p_party_size > v_invitation.max_party_size then
      raise exception 'INVALID_PARTY_SIZE' using errcode = '22023';
    end if;
    v_party_size := p_party_size::smallint;
  else
    v_party_size := 1;
  end if;

  insert into public.rsvps (
    guest_name,
    attending,
    email,
    note,
    edit_key_hash,
    party_size
  )
  values (
    v_invitation.guest_name,
    p_attending,
    pg_catalog.lower(pg_catalog.btrim(p_email)),
    pg_catalog.btrim(p_note),
    extensions.digest(pg_catalog.gen_random_uuid()::text, 'sha256'),
    v_party_size
  )
  returning id into v_rsvp_id;

  update public.rsvp_invitations
  set redeemed_at = pg_catalog.now(),
      rsvp_id = v_rsvp_id
  where id = v_invitation.id;

  return query
    select v_invitation.guest_name, p_attending, v_party_size, v_rsvp_id;
end;
$$;

revoke all on function private.redeem_guest_invitation(text, boolean, text, text, integer) from public, anon, authenticated;
grant execute on function private.redeem_guest_invitation(text, boolean, text, text, integer) to anon, authenticated;

create or replace function public.redeem_guest_invitation(
  p_token text,
  p_attending boolean,
  p_email text,
  p_note text,
  p_party_size integer
)
returns table (
  guest_name text,
  attending boolean,
  party_size smallint,
  rsvp_id uuid
)
language sql
security invoker
set search_path = ''
as $$
  select * from private.redeem_guest_invitation(
    p_token, p_attending, p_email, p_note, p_party_size
  );
$$;

revoke all on function public.redeem_guest_invitation(text, boolean, text, text, integer) from public, anon, authenticated;
grant execute on function public.redeem_guest_invitation(text, boolean, text, text, integer) to anon, authenticated;

-- Disable the previous generic-key submission path. All new public RSVPs now
-- need a valid invitation token, which is redeemed atomically with the RSVP.
revoke all on function public.save_guest_rsvp(text, boolean, text, text, text, boolean)
  from public, anon, authenticated;
revoke all on function public.save_guest_rsvp(text, boolean, text, text, text, boolean, integer)
  from public, anon, authenticated;
revoke all on function public.lookup_guest_rsvp(text) from public, anon, authenticated;
revoke all on function private.save_guest_rsvp(text, boolean, text, text, text, boolean)
  from public, anon, authenticated;
revoke all on function private.lookup_guest_rsvp(text) from public, anon, authenticated;
