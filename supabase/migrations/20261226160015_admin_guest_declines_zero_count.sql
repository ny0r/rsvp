-- Normalize declines created from the host dashboard to zero guests.
create or replace function private.admin_add_guest(p_guest_name text, p_attending boolean, p_party_size integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
begin
  if not coalesce((select private.is_rsvp_admin()), false) then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;

  insert into public.rsvps (guest_name, attending, party_size, edit_key_hash)
  values (
    btrim(p_guest_name),
    p_attending,
    case when p_attending then p_party_size else 0 end,
    extensions.digest(gen_random_uuid()::text, 'sha256')
  )
  returning id into v_id;

  return v_id;
end;
$function$;

update public.rsvps
set party_size = 0
where attending = false and party_size <> 0;
