-- Age shown on the front card. Safe to run more than once.
alter table public.rsvp_event_settings
  add column if not exists celebrant_age smallint check (celebrant_age is null or celebrant_age between 1 and 120);
