-- Color names and palette title, editable on the host page. Safe to run more than once.
alter table public.rsvp_event_settings
  add column if not exists palette_title text
    check (palette_title is null or char_length(palette_title) <= 30),
  add column if not exists palette_names text
    check (palette_names is null or char_length(palette_names) <= 200);
