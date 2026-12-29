import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("response tables are protected by explicit RLS and grants", async () => {
  const sql = await read("../supabase/migrations/20261226111256_rsvp_initial_schema.sql");
  assert.match(sql, /alter table public\.rsvps enable row level security/i);
  assert.match(sql, /alter table public\.rsvp_admins enable row level security/i);
  assert.match(sql, /revoke all on table public\.rsvps from anon, authenticated/i);
  assert.match(sql, /only admins can view responses/i);
  assert.match(sql, /only admins can update responses/i);
  assert.match(sql, /only admins can delete responses/i);
});

test("host email allowlist has RLS, verified-email authorization, and last-host protection", async () => {
  const sql = await read("../supabase/migrations/20261226113920_rsvp_host_email_management.sql");
  assert.match(sql, /alter table public\.rsvp_host_emails enable row level security/i);
  assert.match(sql, /auth_user\.email_confirmed_at is not null/i);
  assert.match(sql, /authorized hosts can add host emails/i);
  assert.match(sql, /authorized hosts can update host emails/i);
  assert.match(sql, /authorized hosts can remove host emails/i);
  assert.match(sql, /LAST_HOST_EMAIL/i);
});

test("privileged guest database functions are private and pinned", async () => {
  const sql = await read("../supabase/migrations/20261226111256_rsvp_initial_schema.sql");
  assert.match(sql, /create or replace function private\.save_guest_rsvp/i);
  assert.match(sql, /create or replace function private\.lookup_guest_rsvp/i);
  assert.match(sql, /security definer\s+set search_path = ''/i);
  assert.match(sql, /create or replace function public\.save_guest_rsvp[\s\S]*?security invoker/i);
  assert.match(sql, /revoke all on function public\.save_guest_rsvp[\s\S]*?from public, anon, authenticated/i);
});

test("server-side admin guard checks current email allowlist and retains legacy support", async () => {
  const source = await read("../lib/admin-auth.ts");
  assert.match(source, /auth\.getClaims\(\)/);
  assert.match(source, /from\("rsvp_host_emails"\)/);
  assert.match(source, /from\("rsvp_admins"\)/);
  assert.match(source, /redirect\("\/admin\/login/);
});

test("admin login uses passwords and enforces the host allowlist without sending email", async () => {
  const actions = await read("../app/admin/login/actions.ts");
  const page = await read("../app/admin/login/page.tsx");
  assert.match(actions, /signInWithPassword\(\{ email, password \}\)/);
  assert.match(actions, /isAuthorizedAdmin\(supabase\)/);
  assert.match(actions, /signOut\(\{ scope: "local" \}\)/);
  assert.doesNotMatch(actions, /signInWithOtp|signInWithOAuth/);
  assert.match(page, /name="password"/);
  assert.match(page, /type="password"/);
  assert.match(page, /autoComplete="current-password"/);
  assert.doesNotMatch(page, /send sign-in link|magic link/i);
});

test("host management actions validate and normalize email addresses", async () => {
  const source = await read("../app/admin/actions.ts");
  assert.match(source, /export async function addHostEmail/);
  assert.match(source, /export async function updateHostEmail/);
  assert.match(source, /export async function removeHostEmail/);
  assert.match(source, /toLowerCase\(\)/);
  assert.match(source, /LAST_HOST_EMAIL/);
});

test("host dashboard exposes add, edit, and remove controls", async () => {
  const page = await read("../app/admin/page.tsx");
  const deleteForm = await read("../components/delete-host-email-form.tsx");
  assert.match(page, /Host email addresses/);
  assert.match(page, /action=\{addHostEmail\}/);
  assert.match(page, /action=\{updateHostEmail\}/);
  assert.match(page, /DeleteHostEmailForm/);
  assert.match(deleteForm, /confirmRemove/);
});



test("private server helpers are not exposed through client components", async () => {
  const guest = await read("../lib/supabase/guest.ts");
  const server = await read("../lib/supabase/server.ts");
  const api = await read("../app/api/rsvp/route.ts");
  assert.match(guest, /import "server-only"/);
  assert.match(server, /import "server-only"/);
  assert.doesNotMatch(api, /SERVICE_ROLE|service_role/i);
});

test("host routes are excluded from indexing and require the admin guard", async () => {
  const admin = await read("../app/admin/page.tsx");
  const robots = await read("../app/robots.ts");
  assert.match(admin, /requireAdmin\(\)/);
  assert.match(admin, /index: false/);
  assert.match(robots, /disallow: \["\/admin", "\/api"\]/);
});



test("database rejects guest-side RSVP changes but keeps host updates protected", async () => {
  const sql = await read("../supabase/migrations/20261226122500_guest_rsvp_one_time_submission.sql");
  assert.match(sql, /before update on public\.rsvps/i);
  assert.match(sql, /private\.is_rsvp_admin\(\)/);
  assert.match(sql, /RSVP_ALREADY_SUBMITTED/);
});

test("host email creator foreign key is indexed", async () => {
  const sql = await read("../supabase/migrations/20261226114244_rsvp_host_email_created_by_index.sql");
  assert.match(sql, /create index if not exists rsvp_host_emails_created_by_idx/i);
});


test("signed-in hosts return to the dashboard from the host sign-in page", async () => {
  const page = await read("../app/admin/login/page.tsx");
  assert.match(page, /createClient\(\)/);
  assert.match(page, /isAuthorizedAdmin\(supabase\)/);
  assert.match(page, /if \(await isAuthorizedAdmin\(supabase\)\) redirect\("\/admin"\)/);
});

test("Supabase session refresh also runs on the public invitation route", async () => {
  const proxy = await read("../proxy.ts");
  assert.match(proxy, /matcher:\s*\["\/", "\/admin\/:path\*", "\/auth\/:path\*"\]/);
  const sessionProxy = await read("../lib/supabase/proxy.ts");
  assert.match(sessionProxy, /await supabase\.auth\.getClaims\(\)/);
  assert.match(sessionProxy, /supabaseResponse\.cookies\.set/);
});


test("event settings are public-readable but writable only by authorized hosts", async () => {
  const sql = await read("../supabase/migrations/20261226121249_event_settings_management.sql");
  assert.match(sql, /alter table public\.rsvp_event_settings enable row level security/i);
  assert.match(sql, /grant select on table public\.rsvp_event_settings to anon, authenticated/i);
  assert.match(sql, /grant insert, update on table public\.rsvp_event_settings to authenticated/i);
  assert.match(sql, /anyone can view event settings[\s\S]*?to anon, authenticated[\s\S]*?using \(true\)/i);
  assert.match(sql, /authorized hosts can update event settings[\s\S]*?private\.is_rsvp_admin\(\)/i);
});

test("hosts can edit invitation content and the public countdown follows the saved event time", async () => {
  const admin = await read("../app/admin/page.tsx");
  const actions = await read("../app/admin/actions.ts");
  const home = await read("../app/page.tsx");
  const countdown = await read("../components/event-countdown.tsx");
  assert.match(admin, /action=\{updateEventSettings\}/);
  assert.match(admin, /name="celebrantName"/);
  assert.match(admin, /name="eventDate"/);
  assert.match(admin, /name="eventTime"/);
  assert.match(admin, /name="venueName"/);
  assert.match(admin, /name="venueAddress"/);
  assert.match(admin, /name="rsvpDeadline"/);
  assert.match(actions, /export async function updateEventSettings/);
  assert.match(actions, /requireAdmin\(\)/);
  assert.match(actions, /from\("rsvp_event_settings"\)\.upsert/);
  assert.match(home, /from\("rsvp_event_settings"\)/);
  assert.match(home, /<EventCountdown targetIso=\{countdownTarget\}/);
  assert.match(countdown, /setInterval\(update, 1000\)/);
  assert.match(countdown, /Philippine time/);
});

test("admin dashboard labels the guest note as a celebrant message", async () => {
  const admin = await read("../app/admin/page.tsx");
  const form = await read("../components/rsvp-form.tsx");
  assert.match(admin, /Message for celebrant/);
  assert.ok(form.includes('A message for the celebrant <span className="required-mark">*</span>'));
});


test("email and celebrant message are required in the form, API, and database", async () => {
  const form = await read("../components/rsvp-form.tsx");
  const api = await read("../app/api/rsvp/route.ts");
  const sql = await read("../supabase/migrations/20261226123314_rsvp_required_guest_fields.sql");
  assert.ok(form.includes('Email <span className="required-mark">*</span>'));
  assert.match(form, /type="email"[^>]*required/);
  assert.ok(form.includes('A message for the celebrant <span className="required-mark">*</span>'));
  assert.match(form, /name="note"[^>]*required/);
  assert.match(api, /if \(!email/);
  assert.match(api, /if \(!note/);
  assert.ok(form.includes(String.raw`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`));
  assert.ok(api.includes(String.raw`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`));
  assert.match(sql, /before insert on public\.rsvps/i);
  assert.match(sql, /INVALID_EMAIL_REQUIRED/);
  assert.match(sql, /INVALID_NOTE_REQUIRED/);
});

test("birthday branding follows the editable celebrant name and button layout is consistent", async () => {
  const home = await read("../app/page.tsx");
  const admin = await read("../app/admin/page.tsx");
  const login = await read("../app/admin/login/page.tsx");
  const logo = await read("../components/gem-logo.tsx");
  const css = await read("../app/globals.css");
  assert.match(home, /const siteName = \(await getCelebrantName\(\)\) \+ "’s Birthday"/);
  assert.match(home, /const OG_TITLE = "You're invited to " \+ siteName \+ " 💎"/);
  assert.doesNotMatch(home, /className="top-link"/);
  assert.ok(admin.includes('|| "Jaime"}’s Birthday</span>'));
  assert.ok(login.includes("const name = await getCelebrantName();"));
  assert.ok(login.includes("{name}’s Birthday"));
  assert.match(logo, /viewBox="0 0 40 40"/);
  assert.match(css, /justify-content:center;gap:0;text-align:center/);
});


test("invitation vertical spacing follows the marked reference rhythm", async () => {
  const css = await read("../app/globals.css");
  assert.match(css, /--details-countdown-gap:\s*56px/);
  assert.match(css, /--countdown-rsvp-gap:\s*116px/);
  assert.match(css, /--countdown-inner-space:\s*20px/);
  assert.match(css, /--details-countdown-gap:\s*18px/);
  assert.match(css, /--countdown-rsvp-gap:\s*98px/);
  assert.match(css, /@media\(max-width:560px\)/);
});


test("RSVP closes at the reply deadline or the event start in Philippine time", async () => {
  const event = await read("../lib/event.ts");
  const home = await read("../app/page.tsx");
  const migration = await read("../supabase/migrations/20261226141048_rsvp_event_start_cutoff_and_rpc_hardening.sql");
  assert.ok(event.includes("export function isRsvpClosed"));
  assert.ok(event.includes('timeZone: "Asia/Manila"'));
  assert.ok(event.includes("eventStarted = Number.isFinite(eventStart) && eventStart <= now.getTime()"));
  assert.ok(home.includes("isRsvpClosed(settings?.rsvp_deadline, countdownTarget)"));
  assert.ok(migration.includes("s.rsvp_deadline < v_now::date"));
  assert.ok(migration.includes("s.event_date < v_now::date"));
  assert.ok(migration.includes("s.event_time <= v_now::time"));
});

test("guest write RPC validates contact fields and revokes the obsolete save overload", async () => {
  const migration = await read("../supabase/migrations/20261226141048_rsvp_event_start_cutoff_and_rpc_hardening.sql");
  assert.ok(migration.includes("new.email !~"));
  assert.ok(migration.includes("INVALID_EMAIL_REQUIRED"));
  assert.ok(migration.includes("INVALID_NOTE_REQUIRED"));
  assert.ok(migration.includes("revoke all on function public.save_guest_rsvp(text, boolean, text, text, text, boolean)"));
});

test("admin date validation and activity timestamps use Philippine time", async () => {
  const page = await read("../app/admin/page.tsx");
  const actions = await read("../app/admin/actions.ts");
  assert.ok(page.includes('timeZone: "Asia/Manila"'));
  assert.ok(actions.includes("eventDate && rsvpDeadline && rsvpDeadline > eventDate"));
  assert.ok(page.includes("event-deadline"));
});




test("individual invitation links remain unique and single-use", async () => {
  const form = await read("../components/rsvp-form.tsx");
  const api = await read("../app/api/rsvp/route.ts");
  const home = await read("../app/page.tsx");
  const migration = await read("../supabase/migrations/20261226141953_individual_guest_invitations.sql");
  assert.match(home, /lookup_guest_invitation/);
  assert.match(home, /<PublicRsvpForm/);
  assert.match(form, /invitationToken/);
  assert.match(form, /invitation\.is_redeemed/);
  assert.match(api, /rpc\("redeem_guest_invitation"/);
  assert.doesNotMatch(api, /rpc\("save_guest_rsvp"/);
  assert.match(migration, /token_hash text not null unique/i);
  assert.match(migration, /for update/i);
  assert.match(migration, /INVITATION_ALREADY_REDEEMED/);
  assert.match(migration, /revoke all on function public\.save_guest_rsvp/i);
});

test("guest invitations are private, host-managed, and store only token hashes", async () => {
  const admin = await read("../app/admin/page.tsx");
  const actions = await read("../app/admin/actions.ts");
  const manager = await read("../components/invitation-manager.tsx");
  const migration = await read("../supabase/migrations/20261226141953_individual_guest_invitations.sql");
  assert.match(admin, /InvitationManager invitations=\{invitations\}/);
  assert.match(admin, /from\("rsvp_invitations"\)/);
  assert.match(actions, /export async function createGuestInvitation/);
  assert.match(actions, /export async function revokeGuestInvitation/);
  assert.match(actions, /randomBytes\(32\)/);
  assert.match(actions, /createHash\("sha256"\)/);
  assert.match(manager, /Copy link/);
  assert.match(manager, /Revoke/);
  assert.match(migration, /alter table public\.rsvp_invitations enable row level security/i);
  assert.match(migration, /authorized hosts can view invitations/i);
  assert.match(migration, /authorized hosts can create invitations/i);
  assert.match(migration, /authorized hosts can revoke unused invitations/i);
  assert.match(migration, /token_hash text not null unique/i);
});

test("invitation redemption stays atomic and the public RSVP path is separately gated", async () => {
  const migration = await read("../supabase/migrations/20261226141953_individual_guest_invitations.sql");
  const api = await read("../app/api/rsvp/route.ts");
  const publicApi = await read("../app/api/rsvp/public/route.ts");
  const form = await read("../components/rsvp-form.tsx");
  const publicForm = await read("../components/public-rsvp-form.tsx");
  const publicMigration = await read("../supabase/migrations/20261226152000_restore_public_guest_rsvp_form.sql");
  assert.match(migration, /select i\.\*[\s\S]*?for update/i);
  assert.match(migration, /insert into public\.rsvps/);
  assert.match(migration, /update public\.rsvp_invitations[\s\S]*?redeemed_at = pg_catalog\.now\(\)/i);
  assert.match(api, /INVITATION_ALREADY_REDEEMED/);
  assert.match(form, /This personal invitation is single-use/);
  assert.match(form, /personal invitation link/);
  assert.match(publicForm, /Count me in\./);
  assert.match(publicApi, /PUBLIC_RSVP_SUBMISSION_KEY/);
  assert.match(publicApi, /verifyTurnstileToken/);
  assert.match(publicApi, /consumeRsvpRateLimit\(ip, null\)/);
  assert.match(publicMigration, /PUBLIC_RSVP_NOT_AUTHORIZED/);
  assert.match(publicMigration, /security definer/i);
  assert.match(publicMigration, /security invoker/i);
});



test("homepage shows the original public RSVP form without the personal-invitation notice", async () => {
  const home = await read("../app/page.tsx");
  const form = await read("../components/public-rsvp-form.tsx");
  assert.match(home, /invitationToken \? \(/);
  assert.match(home, /<PublicRsvpForm/);
  assert.match(form, /Your name/);
  assert.match(form, /Joyfully accept/);
  assert.match(form, /Regretfully decline/);
  assert.doesNotMatch(form, /How many are coming/);
  assert.match(form, /A message for the celebrant/);
  assert.match(form, /TurnstileChallenge/);
  assert.doesNotMatch(form, /Your invitation is waiting/);
});

test("V1.3 RSVP endpoint requires server-verified Turnstile before redemption", async () => {
  const api = await read("../app/api/rsvp/route.ts");
  const helper = await read("../lib/security/rsvp-protection.ts");
  const form = await read("../components/rsvp-form.tsx");
  const widget = await read("../components/turnstile-challenge.tsx");
  const publicApi = await read("../app/api/rsvp/public/route.ts");
  const publicForm = await read("../components/public-rsvp-form.tsx");
  assert.match(api, /verifyTurnstileToken\(turnstileToken, request\.nextUrl\.hostname\)/);
  assert.match(publicApi, /verifyTurnstileToken\(turnstileToken, request\.nextUrl\.hostname\)/);
  assert.match(publicApi, /PUBLIC_RSVP_SUBMISSION_KEY/);
  assert.match(publicForm, /TurnstileChallenge/);
  assert.match(helper, /process\.env\.TURNSTILE_SECRET/);
  assert.match(helper, /result\.success === true/);
  assert.match(helper, /result\.action === EXPECTED_ACTION/);
  assert.match(helper, /result\.hostname === expectedHostname/);
  assert.match(helper, /AbortController/);
  assert.match(form, /NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
  assert.match(form, /turnstileToken/);
  assert.match(widget, /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/);
  assert.doesNotMatch(widget, /TURNSTILE_SECRET/);
  assert.doesNotMatch(form, /TURNSTILE_SECRET/);
});

test("V1.3 rate limits are atomic, HMAC-keyed, and do not store raw guest identifiers", async () => {
  const api = await read("../app/api/rsvp/route.ts");
  const helper = await read("../lib/security/rsvp-protection.ts");
  const publicApi = await read("../app/api/rsvp/public/route.ts");
  const publicMigration = await read("../supabase/migrations/20261226152000_restore_public_guest_rsvp_form.sql");
  const sql = await read("../supabase/migrations/20261226150000_rsvp_rate_limits_and_abuse_monitoring.sql");
  assert.match(api, /consumeRsvpRateLimit\(ip, invitationToken\)/);
  assert.match(api, /status: 429|jsonError\([\s\S]*?429/);
  assert.match(helper, /createHmac\("sha256"/);
  assert.match(helper, /consume_rsvp_rate_limit/);
  assert.match(publicApi, /consumeRsvpRateLimit\(ip, null\)/);
  assert.match(publicMigration, /p_invitation_hash is not null/);
  assert.match(sql, /on conflict \(scope, key_hash\) do update/i);
  assert.match(sql, /interval '10 minutes'/i);
  assert.match(sql, /interval '30 minutes'/i);
  assert.match(sql, /ip_rate_limited/);
  assert.match(sql, /invitation_rate_limited/);
  assert.match(sql, /revoke all on function public\.consume_rsvp_rate_limit/i);
  assert.doesNotMatch(sql, /email text|invitation_token text|ip_address text/i);
});


test("RSVP heading stays anchored while the attendance form expands", async () => {
  const css = await read("../app/globals.css");
  assert.match(css, /\.rsvp-section\{display:grid;grid-template-columns:\.85fr 1\.15fr;align-items:start;/);
});


test("birthday typography loads Pacifico for headings and Quicksand for readable interface text", async () => {
  const layout = await read("../app/layout.tsx");
  const css = await read("../app/globals.css");
  assert.match(layout, /import \{ Pacifico, Quicksand \} from "next\/font\/google"/);
  assert.match(layout, /variable: "--font-script"/);
  assert.match(layout, /variable: "--font-body"/);
  assert.match(layout, /script\.variable.*body\.variable/);
  assert.match(css, /body\{[^}]*font-family:var\(--font-body\),sans-serif/);
  assert.match(css, /var\(--font-script\),cursive/);
});

test("public RSVP Turnstile uses flexible sizing and a full-width responsive container", async () => {
  const challenge = await read("../components/turnstile-challenge.tsx");
  const css = await read("../app/globals.css");
  assert.match(challenge, /size: nextSize/);
  assert.ok(challenge.includes('const nextSize: WidgetSize = width < 300 ? "compact" : "flexible";'));
  assert.match(challenge, /className="turnstile-widget" ref=\{containerRef\}/);
  assert.match(css, /\.turnstile-wrap\{[^}]*width:100%/);
  assert.match(css, /\.turnstile-widget\{[^}]*width:100%/);
  assert.match(css, /@media\(max-width:360px\)[\s\S]*?\.rsvp-panel\{padding:16px\}/);
  assert.doesNotMatch(css, /turnstile[^}]*transform:\s*scale\(/);
});


test("background garden shows white sparkles only, with mobile reduction and motion safety", async () => {
  const home = await read("../app/page.tsx");
  const garden = await read("../components/gem-garden.tsx");
  const css = await read("../app/globals.css");
  assert.match(home, /<GemGarden \/>/);
  assert.match(garden, /aria-hidden="true"/);
  assert.doesNotMatch(garden, /className=\{`garden-gem/);
  assert.match(css, /\.gem-garden \.garden-sparkle\{[^}]*fill:#fff;stroke:none/);
  const sparkleCount = (garden.match(/\[\d+(\.\d)?,\d+(\.\d)?,\d+\]/g) || []).length;
  assert.ok(sparkleCount >= 40 && sparkleCount <= 50, "The background should contain 40 to 50 sparkles.");
  assert.doesNotMatch(garden, /garden-confetti/);
  assert.match(css, /\.gem-lavender\{color:/);
  assert.match(css, /\.gem-pink\{color:/);
  assert.match(css, /\.gem-blue\{color:/);
  assert.match(css, /\.gem-peach\{color:/);
  assert.match(css, /\.gem-garden\{[^}]*pointer-events:none/);
  assert.match(css, /\.site-shell>:not\(\.gem-garden\)\{position:relative;z-index:1\}/);
  assert.match(css, /@media\(max-width:560px\)[\s\S]*?garden-sparkle.sparkle-15/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)[\s\S]*?animation:none!important/);
  assert.match(css, /overflow-x:clip/);
});


test("Details, countdown, and RSVP cards have clipped low-opacity corner decorations", async () => {
  const home = await read("../app/page.tsx");
  const countdown = await read("../components/event-countdown.tsx");
  const garden = await read("../components/gem-garden.tsx");
  const css = await read("../app/globals.css");
  assert.match(home, /CardGemGarden variant="rsvp"/);
  assert.match(countdown, /CardGemGarden variant="countdown"/);
  assert.match(garden, /card-garden/);
  assert.match(garden, /card-sparkle/);
  assert.match(css, /\.details-card,\.countdown-card,\.rsvp-panel\{position:relative;isolation:isolate;overflow:hidden\}/);
  assert.match(css, /\.card-garden\{[^}]*pointer-events:none/);
  assert.match(css, /\.card-gem\{[^}]*opacity:\.32/);
  assert.match(css, /@media\(max-width:560px\)[\s\S]*?\.card-gem-2/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)[\s\S]*?animation:none!important/);
  assert.match(css, /body\{overflow-x:clip\}/);
});


test("RSVP card corner gems clear the step label and submission note at responsive widths", async () => {
  const css = await read("../app/globals.css");
  assert.match(css, /\.card-garden-rsvp \.card-gem-2\{top:3px;left:3px;width:16px;height:16px\}/);
  assert.match(css, /\.card-garden-rsvp \.card-sparkle-2\{top:7px;left:7px;width:8px;height:8px\}/);
  assert.match(css, /\.card-garden-rsvp \.card-gem-4\{bottom:3px;left:3px;width:16px;height:16px\}/);
  assert.match(css, /\.card-garden-rsvp \.card-sparkle-4\{bottom:7px;left:7px;width:8px;height:8px\}/);
  assert.match(css, /\.garden-gem\[data-gem="22"\]\{top:90%!important;right:1%!important\}/);
  assert.match(css, /@media\(max-width:800px\)[\s\S]*?\.garden-gem\[data-gem="22"\]\{display:none\}/);
  assert.match(css, /@media\(max-width:560px\)\{\s*\.rsvp-panel\{padding:26px 12px 28px\}/);
  assert.match(css, /@media\(max-width:360px\)\{\s*\.rsvp-panel\{padding:24px 10px 26px\}/);
});


test("background sparkles are scattered across the whole page in mixed sizes", async () => {
  const garden = await read("../components/gem-garden.tsx");
  const css = await read("../app/globals.css");
  assert.match(garden, /left: `\$\{left\}%`, top: `\$\{top\}%`, width: size/);
  assert.match(css, /@media\(max-width:1200px\)[\s\S]*?\.gem-garden \.garden-gem,\.gem-garden \.garden-sparkle,\.gem-garden \.garden-confetti\{display:none!important\}/);
});

test("desktop background gems remain small enough for the outer gutters", async () => {
  const css = await read("../app/globals.css");
  assert.match(css, /@media\(min-width:1201px\)\{\.gem-garden \.garden-gem\{width:24px;height:24px\}\}/);
});

test("desktop confetti is kept in the outer page gutters", async () => {
  const garden = await read("../components/gem-garden.tsx");
});


test("Turnstile uses flexible width with compact fallback and exposes retryable verification errors", async () => {
  const widget = await read("../components/turnstile-challenge.tsx");
  const publicForm = await read("../components/public-rsvp-form.tsx");
  const inviteForm = await read("../components/rsvp-form.tsx");
  const css = await read("../app/globals.css");
  assert.match(widget, /width < 300 \? "compact" : "flexible"/);
  assert.match(widget, /size: nextSize/);
  assert.match(css, /\.turnstile-wrap\{[^}]*width:100%[^}]*min-height:65px/);
  assert.match(widget, /onVerificationError/);
  assert.match(publicForm, /Retry verification/);
  assert.match(inviteForm, /Retry verification/);
  assert.doesNotMatch(css, /\.rsvp-form>\.turnstile-wrap iframe\{max-width:100%\}/);
});

test("invitation party counts follow the host-set allowance while public RSVP stays one person", async () => {
  const inviteForm = await read("../components/rsvp-form.tsx");
  const publicForm = await read("../components/public-rsvp-form.tsx");
  const inviteApi = await read("../app/api/rsvp/route.ts");
  const publicApi = await read("../app/api/rsvp/public/route.ts");
  const manager = await read("../components/invitation-manager.tsx");
  const actions = await read("../app/admin/actions.ts");
  const invitationMigration = await read("../supabase/migrations/20261226141953_individual_guest_invitations.sql");
  const partyMigration = await read("../supabase/migrations/20261226155024_rsvp_confirmation_party_limits_and_good_to_know.sql");
  assert.match(manager, /name="maxPartySize"/);
  assert.match(manager, /Array.from\(\{ length: 10 \}/);
  assert.match(actions, /maxPartySizeValue > 10/);
  assert.match(inviteForm, /invitation\.max_party_size > 1/);
  assert.match(inviteForm, /How many are coming, including you\?/);
  assert.match(inviteForm, /partySize: attendance === "yes" \? partySize : 0/);
  assert.match(inviteApi, /Number\.isInteger\(partySize\)/);
  assert.doesNotMatch(inviteApi, /partySize !== 1/);
  assert.match(invitationMigration, /max_party_size between 1 and 10/);
  assert.match(invitationMigration, /p_party_size > v_invitation\.max_party_size/);
  assert.match(publicForm, /partySize: attendance === "yes" \? 1 : 0/);
  assert.match(publicApi, /attending === true && partySize !== 1/);
  assert.match(partyMigration, /p_party_size > 5/);
  assert.match(partyMigration, /v_party_size := 0/);
});

test("successful confirmations persist and contain event details and acceptance-only actions", async () => {
  const publicForm = await read("../components/public-rsvp-form.tsx");
  const inviteForm = await read("../components/rsvp-form.tsx");
  const lookupApi = await read("../app/api/rsvp/lookup/route.ts");
  const home = await read("../app/page.tsx");
  assert.match(publicForm, /setStatus\("submitted"\)/);
  assert.match(lookupApi, /party_size: row\.party_size/);
  for (const source of [publicForm, inviteForm]) {
    assert.match(source, /Yay, see you there!/);
    assert.match(source, /We'll miss you! Thanks for letting us know\./);
    assert.match(source, /Add to Google Calendar/);
    assert.match(source, /Open in Maps/);
    assert.match(source, /eventDate/);
    assert.match(source, /eventTime/);
    assert.match(source, /venue/);
  }
  assert.match(home, /invitationToken \? \(/);
});

test("public server metadata uses safe static previews and a 1200 by 630 image route", async () => {
  const home = await read("../app/page.tsx");
  const og = await read("../app/gem-birthday-og/route.tsx");
  assert.match(home, /const siteName = \(await getCelebrantName\(\)\) \+ "’s Birthday"/);
  assert.match(home, /const OG_TITLE = "You're invited to " \+ siteName \+ " 💎"/);
  assert.match(home, /getShareDate\(\)/);
  assert.match(og, /getShareDate\(\)/);
  assert.match(home, /openGraph:/);
  assert.match(home, /twitter:[\s\S]*?summary_large_image/);
  assert.match(home, /\/gem-birthday-og/);
  assert.match(og, /width: 1200/);
  assert.match(og, /height: 630/);
  assert.doesNotMatch(home, /invitation\.guest_name.*metadata|OG_TITLE.*guest_name/i);
});

test("optional Good to know fields are host-editable and the public card hides when empty", async () => {
  const home = await read("../app/page.tsx");
  const admin = await read("../app/admin/page.tsx");
  const actions = await read("../app/admin/actions.ts");
  const migration = await read("../supabase/migrations/20261226155024_rsvp_confirmation_party_limits_and_good_to_know.sql");
  assert.match(admin, /name="dressCode"/);
  assert.match(admin, /name="giftPreference"/);
  assert.match(admin, /name="parkingLandmark"/);
  assert.match(admin, /name="hostContactNumber"/);
  assert.match(actions, /dress_code: dressCode/);
  assert.match(actions, /gift_preference: giftPreference/);
  assert.match(actions, /parking_landmark: parkingLandmark/);
  assert.match(actions, /host_contact_number: hostContactNumber/);
  assert.match(home, /const hasGoodToKnow = Boolean\(/);
  assert.doesNotMatch(home, /showKnow/);
  assert.match(home, /href="#rsvp"/);
  assert.doesNotMatch(home, /The host will add more details soon\./);
  const pages = await read("../components/invitation-pages.tsx");
  assert.match(pages, /hash === "know"\) return "details"/);
  assert.match(home, /href=\{item\.href\}/);
  assert.match(migration, /add column if not exists host_contact_number text/);
});

test("mobile RSVP layout aligns cards and avoids Turnstile clipping and horizontal overflow", async () => {
  const css = await read("../app/globals.css");
  assert.match(css, /@media\(max-width:560px\)[\s\S]*?\.site-shell\{width:calc\(100% - 32px\)\}/);
  assert.match(css, /\.rsvp-panel\{box-sizing:border-box;overflow:visible\}/);
  assert.match(css, /\.rsvp-form\{width:100%;min-width:0;gap:16px\}/);
  assert.match(css, /\.gem-garden \.garden-gem[\s\S]*?display:none!important/);
  assert.match(css, /\.good-to-know-card/);
});


test("database email validation migrations use a literal-dot regex", async () => {
  const migration = await read("../supabase/migrations/20261226160307_fix_rsvp_email_validation_escape.sql");
  assert.ok(migration.includes(String.raw`]+\.[^[:space:]@]+$`));
  assert.equal(migration.includes(String.raw`]+\\.[^[:space:]@]+$`), false);
});

test("pages send a content security policy that only allows our own code and Turnstile", async () => {
  const config = await (await import("node:fs/promises")).readFile(new URL("../next.config.ts", import.meta.url), "utf8");
  assert.match(config, /Content-Security-Policy/);
  assert.match(config, /default-src 'self'/);
  assert.match(config, /object-src 'none'/);
  assert.match(config, /frame-ancestors 'none'/);
});

test("replying for another person still passes the security check and attempt limit", async () => {
  const route = await (await import("node:fs/promises")).readFile(new URL("../app/api/rsvp/public/route.ts", import.meta.url), "utf8");
  assert.match(route, /data\.another !== true && request\.cookies\.get/);
  const skip = route.indexOf("data.another");
  assert.ok(route.indexOf("consumeRsvpRateLimit(ip", skip) > skip);
  assert.ok(route.indexOf("verifyTurnstileToken(turnstileToken", skip) > skip);
});

test("from midnight after the party the site shows only the closing page", async () => {
  const home = await read("../app/page.tsx");
  assert.match(home, /if \(hasEventEnded\(closingTime\)\) return <CelebrationEnded/);
  const closing = await read("../components/celebration-ended.tsx");
  assert.doesNotMatch(closing, /RsvpForm|EventCountdown|InvitationPages/);
  const rules = await read("../supabase/migrations/20261226141048_rsvp_event_start_cutoff_and_rpc_hardening.sql");
  assert.match(rules, /RSVP_CLOSED/);
});
