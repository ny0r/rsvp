-- Editable public birthday event details.
-- Visitors may read the event card; only authorized hosts may change it.

create table if not exists public.rsvp_event_settings (
  id smallint primary key default 1 check (id = 1),
  celebrant_name text null check (celebrant_name is null or char_length(celebrant_name) <= 100),
  event_date date null,
  event_time time without time zone null,
  venue_name text null check (venue_name is null or char_length(venue_name) <= 120),
  venue_address text null check (venue_address is null or char_length(venue_address) <= 300),
  rsvp_deadline date null,
  updated_at timestamptz not null default now()
);

comment on table public.rsvp_event_settings is
  'Single editable birthday invitation record. Public can read event details; only authorized hosts can modify them.';

alter table public.rsvp_event_settings enable row level security;

revoke all on table public.rsvp_event_settings from public, anon, authenticated;
grant select on table public.rsvp_event_settings to anon, authenticated;
grant insert, update on table public.rsvp_event_settings to authenticated;

create policy "anyone can view event settings"
on public.rsvp_event_settings
for select
to anon, authenticated
using (true);

create policy "authorized hosts can insert event settings"
on public.rsvp_event_settings
for insert
to authenticated
with check ((select private.is_rsvp_admin()));

create policy "authorized hosts can update event settings"
on public.rsvp_event_settings
for update
to authenticated
using ((select private.is_rsvp_admin()))
with check ((select private.is_rsvp_admin()));

insert into public.rsvp_event_settings (id)
values (1)
on conflict (id) do nothing;
