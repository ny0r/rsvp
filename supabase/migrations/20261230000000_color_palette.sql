-- Color palette shown on the RSVP page. Safe to run more than once.
alter table public.rsvp_event_settings
  add column if not exists palette_colors text
    check (palette_colors is null or palette_colors ~ '^#[0-9A-F]{6}(,#[0-9A-F]{6}){0,7}$'),
  add column if not exists palette_photo text
    check (palette_photo is null or (palette_photo like 'data:image/jpeg;base64,%' and char_length(palette_photo) <= 300000));
