-- Keep the privileged rate-limit implementation out of the exposed public schema.
alter function public.consume_rsvp_rate_limit(text, text) set schema private;

alter table private.rsvp_rate_limits disable row level security;
alter table private.rsvp_security_events disable row level security;

revoke all on function private.consume_rsvp_rate_limit(text, text) from public, anon, authenticated;
grant execute on function private.consume_rsvp_rate_limit(text, text) to anon;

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
language sql
security invoker
set search_path = ''
as $$
  select * from private.consume_rsvp_rate_limit(p_ip_hash, p_invitation_hash);
$$;

revoke all on function public.consume_rsvp_rate_limit(text, text) from public, anon, authenticated;
grant execute on function public.consume_rsvp_rate_limit(text, text) to anon;
