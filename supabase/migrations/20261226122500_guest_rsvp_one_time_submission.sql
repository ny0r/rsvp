-- Lock guest responses after their first successful submission.
-- Hosts retain permission to manage RSVP rows through their authenticated dashboard.

create or replace function private.prevent_guest_rsvp_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_rsvp_admin()) then
    raise exception 'RSVP_ALREADY_SUBMITTED'
      using errcode = '42501',
            hint = 'Guests may submit one response. Contact the host for corrections.';
  end if;

  return new;
end;
$$;

revoke all on function private.prevent_guest_rsvp_update() from public, anon, authenticated;

drop trigger if exists prevent_guest_rsvp_update on public.rsvps;

create trigger prevent_guest_rsvp_update
before update on public.rsvps
for each row
execute function private.prevent_guest_rsvp_update();

comment on function private.prevent_guest_rsvp_update() is
  'Blocks guest-side changes after submission while preserving authorized host updates.';
