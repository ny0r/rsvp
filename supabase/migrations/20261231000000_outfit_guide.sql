-- Ladies and gentlemen outfit guide on the second page. Safe to run more than once.
alter table public.rsvp_event_settings
  add column if not exists ladies_photo text
    check (ladies_photo is null or (ladies_photo like 'data:image/jpeg;base64,%' and char_length(ladies_photo) <= 300000)),
  add column if not exists ladies_outfit text
    check (ladies_outfit is null or char_length(ladies_outfit) <= 80),
  add column if not exists gents_photo text
    check (gents_photo is null or (gents_photo like 'data:image/jpeg;base64,%' and char_length(gents_photo) <= 300000)),
  add column if not exists gents_outfit text
    check (gents_outfit is null or char_length(gents_outfit) <= 80);
