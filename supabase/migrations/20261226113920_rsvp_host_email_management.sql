-- Host email allowlist management.
-- Each allowed address must also belong to a confirmed Supabase Auth user.
-- No public sign-up or Auth admin/service-role API is introduced.

create table if not exists public.rsvp_host_emails (
  email text primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null references auth.users(id) on delete set null default auth.uid(),
  constraint rsvp_host_emails_email_format check (
    email = lower(btrim(email))
    and char_length(email) between 6 and 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  )
);

comment on table public.rsvp_host_emails is
  'Email allowlist for birthday RSVP hosts. Each email must match a confirmed Supabase Auth user. Manage from the protected admin dashboard.';

alter table public.rsvp_host_emails enable row level security;

revoke all on table public.rsvp_host_emails from public, anon, authenticated;
grant select, insert, update, delete on table public.rsvp_host_emails to authenticated;

-- Authorization is based on the verified Auth user's current email address.
-- Keep legacy user-id allowlist rows working during transition.
create or replace function private.is_rsvp_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and (
      exists (
        select 1
        from auth.users as auth_user
        join public.rsvp_host_emails as allowed_email
          on lower(allowed_email.email) = lower(auth_user.email)
        where auth_user.id = (select auth.uid())
          and auth_user.email_confirmed_at is not null
      )
      or exists (
        select 1
        from public.rsvp_admins as legacy_admin
        where legacy_admin.user_id = (select auth.uid())
      )
    );
$$;

revoke all on function private.is_rsvp_admin() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_rsvp_admin() to authenticated;

create policy "authorized hosts can view host emails"
on public.rsvp_host_emails
for select
to authenticated
using ((select private.is_rsvp_admin()));

create policy "authorized hosts can add host emails"
on public.rsvp_host_emails
for insert
to authenticated
with check ((select private.is_rsvp_admin()));

create policy "authorized hosts can update host emails"
on public.rsvp_host_emails
for update
to authenticated
using ((select private.is_rsvp_admin()))
with check ((select private.is_rsvp_admin()));

create policy "authorized hosts can remove host emails"
on public.rsvp_host_emails
for delete
to authenticated
using ((select private.is_rsvp_admin()));

-- Serialize deletions and protect the installation from removing its final host.
create or replace function private.prevent_last_rsvp_host_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_host_count bigint;
  v_legacy_admin_exists boolean;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('birthday-rsvp-host-email-allowlist')::bigint
  );

  select count(*) into v_host_count
  from public.rsvp_host_emails;

  select exists (select 1 from public.rsvp_admins)
  into v_legacy_admin_exists;

  if v_host_count <= 1 and not v_legacy_admin_exists then
    raise exception 'LAST_HOST_EMAIL'
      using errcode = '23514',
            hint = 'Add another authorized host before removing this address.';
  end if;

  return old;
end;
$$;

revoke all on function private.prevent_last_rsvp_host_removal() from public, anon, authenticated;

drop trigger if exists prevent_last_host_email_delete
on public.rsvp_host_emails;

create trigger prevent_last_host_email_delete
before delete on public.rsvp_host_emails
for each row
execute function private.prevent_last_rsvp_host_removal();
