-- Guest count and reply-by enforcement. Safe to run more than once.
alter table public.rsvps
  add column if not exists party_size smallint not null default 1
  check (party_size between 1 and 10);

create or replace function private.apply_guest_rsvp_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce((select private.is_rsvp_admin()), false) and exists (
    select 1 from public.rsvp_event_settings s
    where s.id = 1 and s.rsvp_deadline < (now() at time zone 'Asia/Manila')::date
  ) then
    raise exception 'RSVP_CLOSED' using errcode = '22023';
  end if;

  new.party_size := coalesce(nullif(current_setting('rsvp.party_size', true), '')::smallint, new.party_size);
  return new;
end;
$$;

revoke all on function private.apply_guest_rsvp_rules() from public, anon, authenticated;

drop trigger if exists apply_guest_rsvp_rules on public.rsvps;
create trigger apply_guest_rsvp_rules
before insert on public.rsvps
for each row execute function private.apply_guest_rsvp_rules();

create or replace function public.save_guest_rsvp(
  p_guest_name text,
  p_attending boolean,
  p_email text,
  p_note text,
  p_edit_key text,
  p_is_update boolean,
  p_party_size integer
)
returns table (rsvp_id uuid, updated_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform set_config('rsvp.party_size', p_party_size::text, true);
  return query select * from private.save_guest_rsvp(
    p_guest_name, p_attending, p_email, p_note, p_edit_key, p_is_update
  );
end;
$$;

revoke all on function public.save_guest_rsvp(text, boolean, text, text, text, boolean, integer) from public, anon, authenticated;
grant execute on function public.save_guest_rsvp(text, boolean, text, text, text, boolean, integer) to anon, authenticated;
