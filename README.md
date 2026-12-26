# Birthday RSVP

Gem's Birthday invitation and RSVP app, built with Next.js 16, React 19, TypeScript, Supabase Auth/Postgres/RLS, and Vercel.

## Production site

**Invitation:** https://bday-ni-gem.vercel.app  
**Host login:** https://bday-ni-gem.vercel.app/admin/login

## Existing backend

Supabase project: [rsvp dashboard](https://supabase.com/dashboard/project/uhzttzmgmkjgggetavbq)  
Project reference: `uhzttzmgmkjgggetavbq` · Region: Seoul (`ap-northeast-2`)  
API URL: `https://uhzttzmgmkjgggetavbq.supabase.co`

The initial migration creates private response storage, guest edit-key RPCs, and database-level host authorization. The host email allowlist is managed from the protected admin dashboard.

## Local setup

1. Install Node.js 22 or later.
2. Copy `.env.example` to `.env.local`.
3. Add the project's publishable key from Supabase → Project Settings → API Keys.
4. Run the app and sign in with an authorized host account. Set the birthday name, date, time, venue, address, and RSVP deadline in **Admin → Event details**. These values are saved in Supabase and displayed on the public invitation.
5. Run:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Initial host bootstrap — one time

The first host must be provisioned once by the Supabase project owner. This avoids a public first-user-wins admin setup.

1. Create the first host as a **confirmed Supabase Auth user** in Supabase → Authentication → Users, and set a password for that account.
2. Open the Supabase SQL Editor and insert that exact Auth email:

```sql
insert into public.rsvp_host_emails (email)
values (lower('owner@example.com'))
on conflict (email) do nothing;
```

3. Sign in at `/admin/login` using that account's email and password.

After the first host is authorized, email addresses can be added, edited, and removed under **Host email addresses** in the admin dashboard. Each address must match a confirmed user under Supabase Authentication → Users. Public sign-up remains disabled; the host email list is the application access allowlist. New hosts need a confirmed Auth account with a password before they can sign in.

For an existing host's own email change, add the replacement address first, update the email on the matching Supabase Auth user, sign in with the new address, then remove the old allowlist entry. The database prevents removing the final host email.

## Supabase Auth configuration

- Enable Email/password authentication, require confirmed email addresses, and keep public sign-ups disabled.
- Set or change host passwords from Supabase → Authentication → Users. Do not share passwords between hosts.
- Admin login uses password authentication directly and does not send magic links or sign-in emails. SMTP is not required for normal sign-in. Configure custom SMTP separately before adding any email-based password-recovery flow.
- Set the Supabase Auth Site URL to `https://bday-ni-gem.vercel.app` and add the production callback URL only if you later enable email-based Auth flows that need redirects.

## Deploy on Vercel

Import this repository as a Next.js project (root directory `.`). Add the variables in `.env.example` to Production, Preview, and Development. Set `NEXT_PUBLIC_SITE_URL` to the final production origin. Pushes to `main` deploy through Git integration.

## Checks

```bash
npm run test:security
npm run typecheck
npm run build
```

The database RLS test is in `supabase/tests/rsvp_rls.test.sql`. Run it with `npx supabase test db` after linking and starting a local Supabase stack.

## Guest RSVP privacy

- Guests submit without creating an account, using an individual invitation link created by an authorized host.
- Each invitation uses a cryptographically random 256-bit token. Only its SHA-256 hash is stored in Postgres; the raw link is shown to the host once at creation.
- The database locks the invitation row during redemption, inserts the RSVP and marks the invitation as used in one transaction. The same link cannot create a second RSVP from another browser or device.
- Hosts can set each invitation's guest allowance, see whether it is unused, used or revoked, and revoke an unused invitation. Lost links must be revoked and replaced.
- The RSVP form requires a valid email address and a birthday message for the celebrant. Guest-side edits are disabled; authorized hosts can still manage attendance. There is no public guest-list endpoint.
- Guests can open the event overview without a token, but the RSVP form requires a valid personal invitation link. Public RSVP intake stays open through the full reply-by date in Philippine time, but closes at the configured event start if that comes first. The cutoff is enforced in the invitation page and by a PostgreSQL insert trigger.
- Hosts must have a confirmed Supabase Auth account and an email on the protected host allowlist.
- Host routes verify the signed-in identity server-side. RLS independently restricts response reads, edits, deletions, and host-list management to authorized hosts.
- No service-role key is used by the application.
- A basic honeypot is included; CAPTCHA/Turnstile and edge rate limiting can be added for stronger spam resistance.

Admin response timestamps are displayed in Philippine time (PHT). The host dashboard rejects a reply-by date later than the event date.

Event details are stored in the single-row `public.rsvp_event_settings` table. Visitors can read the invitation details, while only authorized hosts can add or edit them. The live countdown uses the saved event date and time in Philippine time (PHT); it stays in a setup state until both are supplied.
