-- Restore the classic public RSVP experience without exposing unrestricted database writes.
-- Public submissions require both server-verified Turnstile and a server-only gate key.
-- The gate key itself is stored only in the Vercel Production environment.

-- Public RSVP requests have an IP bucket only; invitation requests keep both buckets.
create or replace function private.consume_rsvp_rate_limit(
  p_ip_hash text,
  p_invitation_hash text
)
returns table (
  allowed boolean,
  reason text,
  ip_attempts integer,
  invitation_attempts integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_ip_attempts integer;
  v_invitation_attempts integer := 0;
  v_reason text := null;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$'
     or (p_invitation_hash is not null and p_invitation_hash !~ '^[0-9a-f]{64}$') then
    raise exception 'INVALID_RATE_LIMIT_KEY' using errcode = '22023';
  end if;

  insert into private.rsvp_rate_limits(scope, key_hash, window_started_at, attempts)
  values ('ip', p_ip_hash, v_now, 1)
  on conflict (scope, key_hash) do update
    set attempts = case
          when private.rsvp_rate_limits.window_started_at <= v_now - interval '10 minutes' then 1
          else private.rsvp_rate_limits.attempts + 1
        end,
        window_started_at = case
          when private.rsvp_rate_limits.window_started_at <= v_now - interval '10 minutes' then v_now
          else private.rsvp_rate_limits.window_started_at
        end
  returning attempts into v_ip_attempts;

  if p_invitation_hash is not null then
    insert into private.rsvp_rate_limits(scope, key_hash, window_started_at, attempts)
    values ('invitation', p_invitation_hash, v_now, 1)
    on conflict (scope, key_hash) do update
      set attempts = case
            when private.rsvp_rate_limits.window_started_at <= v_now - interval '30 minutes' then 1
            else private.rsvp_rate_limits.attempts + 1
          end,
          window_started_at = case
            when private.rsvp_rate_limits.window_started_at <= v_now - interval '30 minutes' then v_now
            else private.rsvp_rate_limits.window_started_at
          end
    returning attempts into v_invitation_attempts;
  end if;

  delete from private.rsvp_rate_limits
  where window_started_at < v_now - interval '1 day';

  if v_ip_attempts > 20 then
    v_reason := 'ip';
    insert into private.rsvp_security_events(event_code, key_hash)
    values ('ip_rate_limited', p_ip_hash);
  elsif p_invitation_hash is not null and v_invitation_attempts > 5 then
    v_reason := 'invitation';
    insert into private.rsvp_security_events(event_code, key_hash)
    values ('invitation_rate_limited', p_invitation_hash);
  end if;

  delete from private.rsvp_security_events
  where created_at < v_now - interval '30 days';

  return query select v_reason is null, v_reason, v_ip_attempts, v_invitation_attempts;
end;
$$;

revoke all on function private.consume_rsvp_rate_limit(text, text) from public, anon, authenticated;
grant execute on function private.consume_rsvp_rate_limit(text, text) to anon;

-- The only privileged public-form insertion path. The 256-bit gate is never shipped
-- to the browser; its SHA-256 digest is the only value stored in this migration.
create or replace function private.submit_public_guest_rsvp(
  p_gate text,
  p_guest_name text,
  p_attending boolean,
  p_email text,
  p_note text,
  p_edit_key text,
  p_party_size integer
)
returns table (rsvp_id uuid, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_party_size integer;
begin
  if p_gate is null
     or pg_catalog.encode(extensions.digest(p_gate, 'sha256'), 'hex')
        <> 'a8c506a0220c9cc6a99c052a5e3753e197c2532cba5d1934f19024b4c0e02fff' then
    raise exception 'PUBLIC_RSVP_NOT_AUTHORIZED' using errcode = '42501';
  end if;

  if p_guest_name is null
     or pg_catalog.char_length(pg_catalog.btrim(p_guest_name)) < 2
     or pg_catalog.char_length(pg_catalog.btrim(p_guest_name)) > 80 then
    raise exception 'INVALID_NAME' using errcode = '22023';
  end if;
  if p_attending is null then
    raise exception 'INVALID_ATTENDANCE' using errcode = '22023';
  end if;
  if p_email is null
     or pg_catalog.char_length(pg_catalog.btrim(p_email)) < 6
     or pg_catalog.char_length(pg_catalog.btrim(p_email)) > 254
     or pg_catalog.btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$' then
    raise exception 'INVALID_EMAIL' using errcode = '22023';
  end if;
  if p_note is null
     or pg_catalog.char_length(pg_catalog.btrim(p_note)) < 1
     or pg_catalog.char_length(pg_catalog.btrim(p_note)) > 500 then
    raise exception 'INVALID_NOTE' using errcode = '22023';
  end if;
  if p_edit_key is null
     or pg_catalog.char_length(p_edit_key) < 40
     or pg_catalog.char_length(p_edit_key) > 64
     or p_edit_key !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'INVALID_EDIT_KEY' using errcode = '22023';
  end if;

  if p_attending then
    if p_party_size is null or p_party_size < 1 or p_party_size > 10 then
      raise exception 'INVALID_PARTY_SIZE' using errcode = '22023';
    end if;
    v_party_size := p_party_size;
  else
    v_party_size := 1;
  end if;

  perform pg_catalog.set_config('rsvp.party_size', v_party_size::text, true);
  return query
    select * from private.save_guest_rsvp(
      pg_catalog.btrim(p_guest_name),
      p_attending,
      pg_catalog.lower(pg_catalog.btrim(p_email)),
      pg_catalog.btrim(p_note),
      p_edit_key,
      false
    );
end;
$$;

revoke all on function private.submit_public_guest_rsvp(text, text, boolean, text, text, text, integer)
  from public, anon, authenticated;
grant execute on function private.submit_public_guest_rsvp(text, text, boolean, text, text, text, integer)
  to anon;

create or replace function public.submit_public_guest_rsvp(
  p_gate text,
  p_guest_name text,
  p_attending boolean,
  p_email text,
  p_note text,
  p_edit_key text,
  p_party_size integer
)
returns table (rsvp_id uuid, updated_at timestamptz)
language sql
security invoker
set search_path = ''
as $$
  select * from private.submit_public_guest_rsvp(
    p_gate, p_guest_name, p_attending, p_email, p_note, p_edit_key, p_party_size
  );
$$;

revoke all on function public.submit_public_guest_rsvp(text, text, boolean, text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.submit_public_guest_rsvp(text, text, boolean, text, text, text, integer)
  to anon;

-- This lookup returns only the guest name and attendance, never the private email/message.
create or replace function private.lookup_public_guest_rsvp(p_edit_key text)
returns table (guest_name text, attending boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.guest_name, r.attending
  from public.rsvps as r
  where p_edit_key is not null
    and pg_catalog.char_length(p_edit_key) between 40 and 64
    and p_edit_key ~ '^[A-Za-z0-9_-]+$'
    and r.edit_key_hash = extensions.digest(p_edit_key, 'sha256')
  limit 1;
$$;

revoke all on function private.lookup_public_guest_rsvp(text) from public, anon, authenticated;
grant execute on function private.lookup_public_guest_rsvp(text) to anon;

create or replace function public.lookup_public_guest_rsvp(p_edit_key text)
returns table (guest_name text, attending boolean)
language sql
security invoker
set search_path = ''
as $$
  select * from private.lookup_public_guest_rsvp(p_edit_key);
$$;

revoke all on function public.lookup_public_guest_rsvp(text) from public, anon, authenticated;
grant execute on function public.lookup_public_guest_rsvp(text) to anon;

comment on function public.submit_public_guest_rsvp(text, text, boolean, text, text, text, integer) is
  'Public RSVP submission guarded by a server-only gate key; applications must also verify Turnstile and enforce rate limits before calling.';
comment on function public.lookup_public_guest_rsvp(text) is
  'Returns only a guest name and attendance for a valid high-entropy browser RSVP reference.';
