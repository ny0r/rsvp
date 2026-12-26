-- V1.3: privacy-preserving RSVP rate limits and abuse telemetry.
create schema if not exists private;

create table if not exists private.rsvp_rate_limits (
  scope text not null check (scope in ('ip', 'invitation')),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  attempts integer not null check (attempts >= 0),
  primary key (scope, key_hash)
);

create table if not exists private.rsvp_security_events (
  id bigint generated always as identity primary key,
  event_code text not null check (event_code in ('ip_rate_limited', 'invitation_rate_limited')),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists rsvp_security_events_created_at_idx
  on private.rsvp_security_events (created_at desc);

revoke all on table private.rsvp_rate_limits from public, anon, authenticated;
revoke all on table private.rsvp_security_events from public, anon, authenticated;
alter table private.rsvp_rate_limits enable row level security;
alter table private.rsvp_security_events enable row level security;

create or replace function public.consume_rsvp_rate_limit(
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
  v_invitation_attempts integer;
  v_reason text := null;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$'
     or p_invitation_hash is null or p_invitation_hash !~ '^[0-9a-f]{64}$' then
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

  delete from private.rsvp_rate_limits
  where window_started_at < v_now - interval '1 day';

  if v_ip_attempts > 20 then
    v_reason := 'ip';
    insert into private.rsvp_security_events(event_code, key_hash)
    values ('ip_rate_limited', p_ip_hash);
  elsif v_invitation_attempts > 5 then
    v_reason := 'invitation';
    insert into private.rsvp_security_events(event_code, key_hash)
    values ('invitation_rate_limited', p_invitation_hash);
  end if;

  delete from private.rsvp_security_events
  where created_at < v_now - interval '30 days';

  return query select v_reason is null, v_reason, v_ip_attempts, v_invitation_attempts;
end;
$$;

revoke all on function public.consume_rsvp_rate_limit(text, text) from public, anon, authenticated;
grant execute on function public.consume_rsvp_rate_limit(text, text) to anon;
