-- Lets hosts edit the front page wording together with the event details.
alter table public.rsvp_event_settings
  add column if not exists invite_eyebrow text check (char_length(invite_eyebrow) <= 80),
  add column if not exists invite_headline text check (char_length(invite_headline) <= 60),
  add column if not exists invite_headline_accent text check (char_length(invite_headline_accent) <= 60),
  add column if not exists invite_message text check (char_length(invite_message) <= 200),
  add column if not exists invite_note text check (char_length(invite_note) <= 100);
