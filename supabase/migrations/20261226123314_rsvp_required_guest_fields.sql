-- Require email and a celebrant message for all new guest RSVP submissions.
-- Existing historical rows are preserved as-is.

create or replace function private.require_guest_rsvp_contact_details()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.email is null or pg_catalog.char_length(pg_catalog.btrim(new.email)) = 0 then
    raise exception 'INVALID_EMAIL_REQUIRED'
      using errcode = '22023',
            hint = 'Please provide an email address.';
  end if;

  if new.note is null or pg_catalog.char_length(pg_catalog.btrim(new.note)) = 0 then
    raise exception 'INVALID_NOTE_REQUIRED'
      using errcode = '22023',
            hint = 'Please include a birthday message for the celebrant.';
  end if;

  return new;
end;
$$;

revoke all on function private.require_guest_rsvp_contact_details() from public, anon, authenticated;

drop trigger if exists require_guest_rsvp_contact_details on public.rsvps;

create trigger require_guest_rsvp_contact_details
before insert on public.rsvps
for each row
execute function private.require_guest_rsvp_contact_details();

comment on function private.require_guest_rsvp_contact_details() is
  'Requires an email address and birthday message on every newly inserted RSVP while preserving old records.';
