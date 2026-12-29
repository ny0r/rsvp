-- Colorway and dress code photo shown on the RSVP page. Safe to run more than once.
alter table public.rsvp_event_settings
  add column if not exists dress_code_photo text
  check (dress_code_photo is null or (dress_code_photo like 'data:image/jpeg;base64,%' and char_length(dress_code_photo) <= 300000));
