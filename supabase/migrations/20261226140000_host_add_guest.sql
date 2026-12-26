-- Let authorized hosts add guests who replied outside the form. Safe to run more than once.

-- Guests must still give an email and a message; hosts adding a guest do not.
create or replace function private.require_guest_rsvp_contact_details()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce((select private.is_rsvp_admin()), false) then
    return new;
  end if;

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

create or replace function private.admin_add_guest(p_guest_name text, p_attending boolean, p_party_size integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not coalesce((select private.is_rsvp_admin()), false) then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;

  -- The random hash means no guest browser can ever claim this row.
  insert into public.rsvps (guest_name, attending, party_size, edit_key_hash)
    values (btrim(p_guest_name), p_attending, p_party_size, extensions.digest(gen_random_uuid()::text, 'sha256'))
    returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.admin_add_guest(p_guest_name text, p_attending boolean, p_party_size integer)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.admin_add_guest(p_guest_name, p_attending, p_party_size);
$$;

revoke all on function private.admin_add_guest(text, boolean, integer) from public, anon, authenticated;
revoke all on function public.admin_add_guest(text, boolean, integer) from public, anon, authenticated;
grant execute on function private.admin_add_guest(text, boolean, integer) to authenticated;
grant execute on function public.admin_add_guest(text, boolean, integer) to authenticated;
