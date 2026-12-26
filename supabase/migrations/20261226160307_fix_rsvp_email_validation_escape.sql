-- Correct the literal-dot escape in email validation for invitation and general submissions.
CREATE OR REPLACE FUNCTION private.redeem_guest_invitation(p_token text, p_attending boolean, p_email text, p_note text, p_party_size integer)
 RETURNS TABLE(guest_name text, attending boolean, party_size smallint, rsvp_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    v_party_size := 0;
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
$function$;

CREATE OR REPLACE FUNCTION private.submit_public_guest_rsvp(p_gate text, p_guest_name text, p_attending boolean, p_email text, p_note text, p_edit_key text, p_party_size integer)
 RETURNS TABLE(rsvp_id uuid, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
     or pg_catalog.btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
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
    if p_party_size is null or p_party_size < 1 or p_party_size > 5 then
      raise exception 'INVALID_PARTY_SIZE' using errcode = '22023';
    end if;
    v_party_size := p_party_size;
  else
    v_party_size := 0;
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
$function$;
