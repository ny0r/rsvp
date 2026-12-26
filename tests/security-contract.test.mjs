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

test("privileged database functions are private, pinned, and narrowly granted", async () => {
  const sql = await read("../supabase/migrations/20261226111256_rsvp_initial_schema.sql");
  assert.match(sql, /create or replace function private\.save_guest_rsvp/i);
  assert.match(sql, /create or replace function private\.lookup_guest_rsvp/i);
  assert.match(sql, /security definer\s+set search_path = ''/i);
  assert.match(sql, /create or replace function public\.save_guest_rsvp[\s\S]*?security invoker/i);
  assert.match(sql, /revoke all on function public\.save_guest_rsvp[\s\S]*?from public, anon, authenticated/i);
});

test("server-side admin guard validates a signed-in identity and allowlist row", async () => {
  const source = await read("../lib/admin-auth.ts");
  assert.match(source, /auth\.getClaims\(\)/);
  assert.match(source, /from\("rsvp_admins"\)/);
  assert.match(source, /redirect\("\/admin\/login/);
});

test("guest API uses one-time edit keys and does not expose direct table access", async () => {
  const source = await read("../app/api/rsvp/route.ts");
  assert.match(source, /randomBytes\(32\)\.toString\("base64url"\)/);
  assert.match(source, /rpc\("save_guest_rsvp"/);
  assert.match(source, /Cache-Control/);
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

test("guests can paste a saved edit key on another device", async () => {
  const form = await read("../components/rsvp-form.tsx");
  assert.match(form, /existing-edit-key/);
  assert.match(form, /manualEditKey/);
});
