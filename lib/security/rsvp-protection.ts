import "server-only";

import { createHmac } from "node:crypto";
import { createGuestClient } from "@/lib/supabase/guest";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const EXPECTED_ACTION = "rsvp_submit";

type SiteverifyResult = {
  success?: boolean;
  action?: string;
  hostname?: string;
};

export function hashRateLimitKey(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

export async function consumeRsvpRateLimit(ip: string, invitationToken: string | null) {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return { allowed: false, reason: "configuration" as const };

  const ipHash = hashRateLimitKey(ip || "unknown", secret);
  const invitationHash = invitationToken ? hashRateLimitKey(invitationToken, secret) : null;
  try {
    const supabase = createGuestClient();
    const { data, error } = await supabase.rpc("consume_rsvp_rate_limit", {
      p_ip_hash: ipHash,
      p_invitation_hash: invitationHash
    });
    if (error) return { allowed: false, reason: "unavailable" as const };
    const row = Array.isArray(data) ? data[0] : null;
    if (!row || typeof row.allowed !== "boolean") {
      return { allowed: false, reason: "unavailable" as const };
    }
    return {
      allowed: row.allowed,
      reason: typeof row.reason === "string" ? row.reason : null
    };
  } catch {
    return { allowed: false, reason: "unavailable" as const };
  }
}

export async function verifyTurnstileToken(
  token: string,
  expectedHostname: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret || typeof token !== "string" || token.length < 1 || token.length > 2048) {
    return false;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      signal: controller.signal,
      cache: "no-store"
    });
    if (!response.ok) return false;
    const result = await response.json() as SiteverifyResult;
    return result.success === true
      && result.action === EXPECTED_ACTION
      && result.hostname === expectedHostname;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
