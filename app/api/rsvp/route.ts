import { NextRequest, NextResponse } from "next/server";
import { createGuestClient } from "@/lib/supabase/guest";
import { consumeRsvpRateLimit, verifyTurnstileToken } from "@/lib/security/rsvp-protection";

export const runtime = "nodejs";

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

  const invitationToken = typeof data.invitationToken === "string" ? data.invitationToken : "";
  const turnstileToken = typeof data.turnstileToken === "string" ? data.turnstileToken : "";
  const attending = data.attending;
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const note = typeof data.note === "string" ? data.note.trim() : "";
  const partySize = attending === true ? Number(data.partySize ?? 1) : 0;

  if (!/^[A-Za-z0-9_-]{43}$/.test(invitationToken)) {
    return jsonError("This personal invitation link is invalid. Please ask the host for a new link.", 404);
  }
  if (typeof attending !== "boolean") {
    return jsonError("Please choose whether you can attend.", 400);
  }
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError("Please enter a valid email address.", 400);
  }
  if (!note || note.length > 500) {
    return jsonError("Please include a birthday message for the celebrant (up to 500 characters).", 400);
  }
  if (attending === true && (!Number.isInteger(partySize) || partySize < 1 || partySize > 10)) {
    return jsonError("Please choose a valid number of guests.", 400);
  }


  const ip = request.headers.get("x-real-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
    ?? "unknown";
  const rateLimit = await consumeRsvpRateLimit(ip, invitationToken);
  if (!rateLimit.allowed) {
    return jsonError(
      rateLimit.reason === "ip" || rateLimit.reason === "invitation"
        ? "Too many attempts. Please wait a little before trying again."
        : "RSVP verification is temporarily unavailable. Please try again later.",
      rateLimit.reason === "ip" || rateLimit.reason === "invitation" ? 429 : 503
    );
  }

  const verified = await verifyTurnstileToken(turnstileToken, request.nextUrl.hostname);
  if (!verified) {
    return jsonError("Please complete the security check and try again.", 403, "TURNSTILE_FAILED");
  }

  try {
    const supabase = createGuestClient();
    const { data: redeemed, error } = await supabase.rpc("redeem_guest_invitation", {
      p_token: invitationToken,
      p_attending: attending,
      p_email: email,
      p_note: note,
      p_party_size: partySize
    });

    if (error) {
      const message = error.message ?? "";
      if (message.includes("INVITATION_ALREADY_REDEEMED") || error.code === "23505") {
        return jsonError("This invitation has already been used. Please contact the host if you need a correction.", 409);
      }
      if (message.includes("INVITATION_REVOKED") || message.includes("INVITATION_INVALID")) {
        return jsonError("This invitation link is no longer valid. Please contact the host.", 404);
      }
      if (message.includes("RSVP_CLOSED")) {
        return jsonError("RSVPs are now closed. Please contact the host.", 403, "RSVP_CLOSED");
      }
      if (message.includes("INVALID_PARTY_SIZE")) {
        return jsonError("This invitation allows fewer guests. Please choose a smaller party size.", 400);
      }
      if (message.includes("INVALID_")) {
        return jsonError("Please check your details and try again.", 400);
      }
      return jsonError("We couldn’t save your RSVP right now. Please try again.", 503);
    }

    const row = Array.isArray(redeemed) ? redeemed[0] : null;
    if (!row) return jsonError("We couldn’t confirm your RSVP. Please refresh the page.", 503);

    return NextResponse.json(
      {
        ok: true,
        guestName: row.guest_name,
        attending: row.attending,
        partySize: row.party_size
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return jsonError("RSVP service is not available right now. Please try again.", 503);
  }
}
