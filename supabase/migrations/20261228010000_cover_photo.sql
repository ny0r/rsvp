-- Photo shown on the front card. Safe to run more than once.
alter table public.rsvp_event_settings
  add column if not exists cover_photo text
  check (cover_photo is null or (cover_photo like 'data:image/jpeg;base64,%' and char_length(cover_photo) <= 200000));
