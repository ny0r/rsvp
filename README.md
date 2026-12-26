# Birthday RSVP

Responsive birthday invitation and guest RSVP app, built with Next.js 16, React 19, TypeScript, Supabase Auth/Postgres/RLS, and Vercel.

## Existing backend

Supabase project: [rsvp dashboard](https://supabase.com/dashboard/project/uhzttzmgmkjgggetavbq)  
Project reference: `uhzttzmgmkjgggetavbq` · Region: Seoul (`ap-northeast-2`)  
API URL: `https://uhzttzmgmkjgggetavbq.supabase.co`

The initial migration `20261226111256_rsvp_initial_schema` is already applied to this project. It creates `rsvps`, `rsvp_admins`, RLS policies, and narrowly scoped guest edit-key RPCs. Guests cannot select or enumerate the RSVP table. Admin reads and changes require an allowlisted Supabase Auth user.

## Local setup

1. Install Node.js 22 or later.
2. Copy `.env.example` to `.env.local`.
3. Add the project's publishable key from Supabase → Project Settings → API Keys.
4. Replace the event placeholders with the birthday name, date, time, venue, address, and RSVP deadline.
5. Run:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Supabase host setup

- Enable Email authentication, turn off public sign-ups, and configure SMTP for reliable magic-link delivery.
- Set the Supabase Site URL and add `http://localhost:3000/auth/callback` plus the production callback URL to the allowed redirect URLs.
- Create the host user under Authentication → Users. Add its UUID to `public.rsvp_admins`:

```sql
insert into public.rsvp_admins (user_id)
values ('YOUR_AUTH_USER_UUID')
on conflict (user_id) do nothing;
```

The application uses only the publishable key. Never expose a service-role/secret key or database password in client code.

## Deploy on Vercel

Import this repository as a Next.js project (root directory `.`). Add the variables in `.env.example` to Production, Preview, and Development. Set `NEXT_PUBLIC_SITE_URL` to the final Vercel production origin and add that origin's `/auth/callback` URL in Supabase Auth. Pushes to `main` deploy through Git integration.

## Checks

```bash
npm run test:security
npm run typecheck
npm run build
```

The database RLS contract test is in `supabase/tests/rsvp_rls.test.sql`. Run it with `npx supabase test db` after linking and starting a local Supabase stack.

Event values remain explicit placeholders until supplied. Guest edit keys are shown to the guest and stored only as SHA-256 hashes in Postgres. The key cannot be recovered by the host if a guest loses it; the host can correct the record from the admin dashboard. A honeypot is included, but production may additionally use Turnstile or an edge rate limiter.
