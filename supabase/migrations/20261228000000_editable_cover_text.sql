-- Editable wording on the invitation's front page. Safe to run more than once.
alter table public.rsvp_event_settings
  add column if not exists cover_badge text check (cover_badge is null or char_length(cover_badge) <= 60),
  add column if not exists cover_headline_1 text check (cover_headline_1 is null or char_length(cover_headline_1) <= 40),
  add column if not exists cover_headline_2 text check (cover_headline_2 is null or char_length(cover_headline_2) <= 40),
  add column if not exists cover_message text check (cover_message is null or char_length(cover_message) <= 200),
  add column if not exists cover_closing text check (cover_closing is null or char_length(cover_closing) <= 100);
