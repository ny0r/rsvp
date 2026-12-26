-- Close guest RSVP intake at the reply deadline or when the event begins.
-- Keep the website, database trigger, and migration history in sync.

create or replace function private.apply_guest_rsvp_rules()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_now timestamp without time zone := pg_catalog.now() at time zone 'Asia/Manila';
begin
  if not coalesce((select private.is_rsvp_admin()), false) and exists (
    select 1 from public.rsvp_event_settings s
    where s.id = 1 and (
      (s.rsvp_deadline is not null and s.rsvp_deadline < v_now::date)
      or (s.event_date is not null and (
        s.event_date < v_now::date
        or (s.event_date = v_now::date and s.event_time is not null and s.event_time <= v_now::time)
      ))
    )
  ) then raise exception 'RSVP_CLOSED' using errcode = '22023'; end if;
  new.party_size := coalesce(nullif(current_setting('rsvp.party_size', true), '')::smallint, new.party_size);
  return new;
end;
$$;
revoke all on function private.apply_guest_rsvp_rules() from public, anon, authenticated;
drop trigger if exists apply_guest_rsvp_rules on public.rsvps;
create trigger apply_guest_rsvp_rules before insert on public.rsvps
for each row execute function private.apply_guest_rsvp_rules();

create or replace function private.require_guest_rsvp_contact_details()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if coalesce((select private.is_rsvp_admin()), false) then return new; end if;
  if new.email is null or pg_catalog.char_length(pg_catalog.btrim(new.email)) = 0 then
    raise exception 'INVALID_EMAIL_REQUIRED' using errcode = '22023',
      hint = 'Please provide an email address.';
  end if;
  if pg_catalog.char_length(new.email) > 254
    or new.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'INVALID_EMAIL' using errcode = '22023',
      hint = 'Please provide a valid email address.';
  end if;
  if new.note is null or pg_catalog.char_length(pg_catalog.btrim(new.note)) = 0 then
    raise exception 'INVALID_NOTE_REQUIRED' using errcode = '22023',
      hint = 'Please include a birthday message for the celebrant.';
  end if;
  if pg_catalog.char_length(new.note) > 500 then
    raise exception 'INVALID_NOTE' using errcode = '22023',
      hint = 'The birthday message must be 500 characters or fewer.';
  end if;
  return new;
end;
$$;
revoke all on function private.require_guest_rsvp_contact_details() from public, anon, authenticated;
drop trigger if exists require_guest_rsvp_contact_details on public.rsvps;
create trigger require_guest_rsvp_contact_details before insert on public.rsvps
for each row execute function private.require_guest_rsvp_contact_details();

-- The current app uses the seven-argument signature with party size.
revoke all on function public.save_guest_rsvp(text, boolean, text, text, text, boolean)
  from public, anon, authenticated;

comment on function private.apply_guest_rsvp_rules() is
  'Rejects guest RSVPs after the reply deadline or birthday start in Asia/Manila; authorized hosts can still backfill guests.';
comment on function private.require_guest_rsvp_contact_details() is
  'Requires valid guest email and a celebrant message for public guest submissions while allowing authorized host backfill.';
