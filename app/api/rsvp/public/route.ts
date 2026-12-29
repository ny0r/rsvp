import { NextRequest, NextResponse } from "next/server";
import { createGuestClient } from "@/lib/supabase/guest";
import { consumeRsvpRateLimit, verifyTurnstileToken } from "@/lib/security/rsvp-protection";

export const runtime = "nodejs";

const SUBMISSION_COOKIE = "birthday_rsvp_submitted";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 5;

function jsonError(message: string, status: number, code?: string) {
  return NextResponse.json(
    { error: message, ...(code ? { code } : {}) },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 12_000) return jsonError("Your response is too large.", 413);

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 12_000) return jsonError("Your response is too large.", 413);
    body = JSON.parse(text);
  } catch {
    return jsonError("Please send a valid RSVP response.", 400);
  }

  if (!body || typeof body !== "object") {
    return jsonError("Please send a valid RSVP response.", 400);
  }

  const data = body as Record<string, unknown>;
  if (typeof data.website === "string" && data.website.trim()) {
    return jsonError("Unable to accept this response.", 400);
  }

  // A browser that already replied must say it is replying for someone else.
  // The security check and attempt limit below still apply to every reply.
  if (data.another !== true && request.cookies.get(SUBMISSION_COOKIE)?.value) {
    return jsonError("An RSVP has already been submitted from this browser. Please contact the host if you need a correction.", 409);
  }

  const gate = process.env.PUBLIC_RSVP_SUBMISSION_KEY;
  if (!gate) return jsonError("RSVP verification is temporarily unavailable. Please contact the host.", 503);

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const attending = data.attending;
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const note = typeof data.note === "string" ? data.note.trim() : "";
  const submissionKey = typeof data.submissionKey === "string" ? data.submissionKey : "";
  const turnstileToken = typeof data.turnstileToken === "string" ? data.turnstileToken : "";
  const partySize = attending === true ? Number(data.partySize ?? 1) : 0;

  if (name.length < 2 || name.length > 80) return jsonError("Please enter a name between 2 and 80 characters.", 400);
  if (typeof attending !== "boolean") return jsonError("Please choose whether you can attend.", 400);
  if (attending === true && partySize !== 1) return jsonError("Each response is for one guest.", 400);
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("Please enter a valid email address.", 400);
  if (!note || note.length > 500) return jsonError("Please include a birthday message for the celebrant (up to 500 characters).", 400);
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(submissionKey)) return jsonError("Please refresh the page and try again.", 400);
  if (!turnstileToken) return jsonError("Please complete the security check and try again.", 403);

  const ip = request.headers.get("x-real-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
    ?? "unknown";

  const rateLimit = await consumeRsvpRateLimit(ip, null);
  if (!rateLimit.allowed) {
    return jsonError(
      rateLimit.reason === "ip"
        ? "Too many attempts. Please wait a little before trying again."
        : "RSVP verification is temporarily unavailable. Please try again later.",
      rateLimit.reason === "ip" ? 429 : 503
    );
  }

  const verified = await verifyTurnstileToken(turnstileToken, request.nextUrl.hostname);
  if (!verified) return jsonError("Please complete the security check and try again.", 403, "TURNSTILE_FAILED");

  try {
    const supabase = createGuestClient();
    const { data: saved, error } = await supabase.rpc("submit_public_guest_rsvp", {
      p_gate: gate,
      p_guest_name: name,
      p_attending: attending,
      p_email: email,
      p_note: note,
      p_edit_key: submissionKey,
      p_party_size: partySize
    });

    if (error) {
      const message = error.message ?? "";
      if (message.includes("RSVP_CLOSED")) return jsonError("RSVPs are now closed. Please contact the host.", 403, "RSVP_CLOSED");
      if (message.includes("RSVP_ALREADY_SUBMITTED") || error.code === "23505") {
        return jsonError("This RSVP has already been submitted. Please contact the host if you need a correction.", 409);
      }
      if (message.includes("INVALID_")) return jsonError("Please check your details and try again.", 400);
      return jsonError("We couldn’t save your RSVP right now. Please try again.", 503);
    }

    const row = Array.isArray(saved) ? saved[0] : null;
    if (!row) return jsonError("We couldn’t confirm your RSVP. Please refresh the page.", 503);

    const response = NextResponse.json(
      { ok: true, editKey: submissionKey, guestName: name, attending, partySize },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
    response.cookies.set(SUBMISSION_COOKIE, submissionKey, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: COOKIE_MAX_AGE
    });
    return response;
  } catch {
    return jsonError("RSVP service is not available right now. Please try again.", 503);
  }
}
