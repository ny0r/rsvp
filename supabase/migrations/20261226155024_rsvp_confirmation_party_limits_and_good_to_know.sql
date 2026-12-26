-- Public/general RSVP limits, zero-party declines, saved guest counts, and optional guest information.
alter table public.rsvps drop constraint if exists rsvps_party_size_check;
alter table public.rsvps add constraint rsvps_party_size_check check (party_size >= 0 and party_size <= 10);

alter table public.rsvp_event_settings
  add column if not exists dress_code text,
  add column if not exists gift_preference text,
  add column if not exists parking_landmark text,
  add column if not exists host_contact_number text;
alter table public.rsvp_event_settings
  add constraint rsvp_event_settings_dress_code_length_check check (dress_code is null or char_length(dress_code) <= 160),
  add constraint rsvp_event_settings_gift_preference_length_check check (gift_preference is null or char_length(gift_preference) <= 160),
  add constraint rsvp_event_settings_parking_landmark_length_check check (parking_landmark is null or char_length(parking_landmark) <= 240),
  add constraint rsvp_event_settings_host_contact_number_length_check check (host_contact_number is null or char_length(host_contact_number) <= 40);

create or replace function private.redeem_guest_invitation(p_token text,p_attending boolean,p_email text,p_note text,p_party_size integer)
returns table (guest_name text,attending boolean,party_size smallint,rsvp_id uuid)
language plpgsql security definer set search_path = ''
as $$
declare v_invitation public.rsvp_invitations%rowtype; v_party_size smallint; v_rsvp_id uuid;
begin
  if p_token is null or char_length(p_token) <> 43 or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'INVITATION_INVALID' using errcode='22023';
  end if;
  if p_attending is null then raise exception 'INVALID_ATTENDANCE' using errcode='22023'; end if;
  if p_email is null or char_length(btrim(p_email)) < 6 or char_length(btrim(p_email)) > 254
     or btrim(p_email) !~ '^[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'INVALID_EMAIL' using errcode='22023';
  end if;
  if p_note is null or char_length(btrim(p_note)) < 1 or char_length(btrim(p_note)) > 500 then
    raise exception 'INVALID_NOTE' using errcode='22023';
  end if;
  select i.* into v_invitation from public.rsvp_invitations i
  where i.token_hash = encode(extensions.digest(p_token,'sha256'),'hex') for update;
  if not found then raise exception 'INVITATION_INVALID' using errcode='22023'; end if;
  if v_invitation.revoked_at is not null then raise exception 'INVITATION_REVOKED' using errcode='22023'; end if;
  if v_invitation.redeemed_at is not null then raise exception 'INVITATION_ALREADY_REDEEMED' using errcode='23505'; end if;
  if p_attending then
    if p_party_size is null or p_party_size < 1 or p_party_size > v_invitation.max_party_size then
      raise exception 'INVALID_PARTY_SIZE' using errcode='22023';
    end if;
    v_party_size := p_party_size::smallint;
  else v_party_size := 0;
  end if;
  insert into public.rsvps(guest_name,attending,email,note,edit_key_hash,party_size)
  values(v_invitation.guest_name,p_attending,lower(btrim(p_email)),btrim(p_note),
    extensions.digest(gen_random_uuid()::text,'sha256'),v_party_size)
  returning id into v_rsvp_id;
  update public.rsvp_invitations set redeemed_at=now(),rsvp_id=v_rsvp_id where id=v_invitation.id;
  return query select v_invitation.guest_name,p_attending,v_party_size,v_rsvp_id;
end;
$$;
revoke all on function private.redeem_guest_invitation(text,boolean,text,text,integer) from public,anon,authenticated;
grant execute on function private.redeem_guest_invitation(text,boolean,text,text,integer) to anon,authenticated;

create or replace function private.submit_public_guest_rsvp(p_gate text,p_guest_name text,p_attending boolean,p_email text,p_note text,p_edit_key text,p_party_size integer)
returns table(rsvp_id uuid,updated_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare v_party_size integer;
begin
  if p_gate is null or encode(extensions.digest(p_gate,'sha256'),'hex') <> 'a8c506a0220c9cc6a99c052a5e3753e197c2532cba5d1934f19024b4c0e02fff' then
    raise exception 'PUBLIC_RSVP_NOT_AUTHORIZED' using errcode='42501';
  end if;
  if p_guest_name is null or char_length(btrim(p_guest_name)) < 2 or char_length(btrim(p_guest_name)) > 80 then
    raise exception 'INVALID_NAME' using errcode='22023';
  end if;
  if p_attending is null then raise exception 'INVALID_ATTENDANCE' using errcode='22023'; end if;
  if p_email is null or char_length(btrim(p_email)) < 6 or char_length(btrim(p_email)) > 254
     or btrim(p_email) !~ '^[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'INVALID_EMAIL' using errcode='22023';
  end if;
  if p_note is null or char_length(btrim(p_note)) < 1 or char_length(btrim(p_note)) > 500 then
    raise exception 'INVALID_NOTE' using errcode='22023';
  end if;
  if p_edit_key is null or char_length(p_edit_key) < 40 or char_length(p_edit_key) > 64 or p_edit_key !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'INVALID_EDIT_KEY' using errcode='22023';
  end if;
  if p_attending then
    if p_party_size is null or p_party_size < 1 or p_party_size > 5 then
      raise exception 'INVALID_PARTY_SIZE' using errcode='22023';
    end if;
    v_party_size := p_party_size;
  else v_party_size := 0;
  end if;
  perform set_config('rsvp.party_size',v_party_size::text,true);
  return query select * from private.save_guest_rsvp(btrim(p_guest_name),p_attending,
    lower(btrim(p_email)),btrim(p_note),p_edit_key,false);
end;
$$;
revoke all on function private.submit_public_guest_rsvp(text,text,boolean,text,text,text,integer) from public,anon,authenticated;
grant execute on function private.submit_public_guest_rsvp(text,text,boolean,text,text,text,integer) to anon;

drop function if exists public.lookup_public_guest_rsvp(text);
drop function if exists private.lookup_public_guest_rsvp(text);
create function private.lookup_public_guest_rsvp(p_edit_key text)
returns table(guest_name text,attending boolean,party_size smallint)
language sql stable security definer set search_path = ''
as $$
  select guest_name,attending,party_size from public.rsvps
  where p_edit_key is not null and char_length(p_edit_key) between 40 and 64
    and p_edit_key ~ '^[A-Za-z0-9_-]+$'
    and edit_key_hash = extensions.digest(p_edit_key,'sha256') limit 1;
$$;
revoke all on function private.lookup_public_guest_rsvp(text) from public,anon,authenticated;
grant execute on function private.lookup_public_guest_rsvp(text) to anon;
create function public.lookup_public_guest_rsvp(p_edit_key text)
returns table(guest_name text,attending boolean,party_size smallint)
language sql security invoker set search_path = ''
as $$ select * from private.lookup_public_guest_rsvp(p_edit_key); $$;
revoke all on function public.lookup_public_guest_rsvp(text) from public,anon,authenticated;
grant execute on function public.lookup_public_guest_rsvp(text) to anon;

comment on column public.rsvp_event_settings.dress_code is 'Optional dress code information displayed in Good to know.';
comment on column public.rsvp_event_settings.gift_preference is 'Optional gift preference information displayed in Good to know.';
comment on column public.rsvp_event_settings.parking_landmark is 'Optional parking or landmark information displayed in Good to know.';
comment on column public.rsvp_event_settings.host_contact_number is 'Optional host phone number displayed as a tappable link.';
