import { NextRequest, NextResponse } from "next/server";
import { createGuestClient } from "@/lib/supabase/guest";

export const runtime = "nodejs";

const SUBMISSION_COOKIE = "birthday_rsvp_submitted";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 5;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 12_000) return jsonError("Your response is too large.", 413);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Please send a valid RSVP response.", 400);
  }

  if (!body || typeof body !== "object") return jsonError("Please send a valid RSVP response.", 400);
  const data = body as Record<string, unknown>;
  if (typeof data.website === "string" && data.website.trim()) return jsonError("Unable to accept this response.", 400);

  if (request.cookies.get(SUBMISSION_COOKIE)?.value) {
    return jsonError("An RSVP has already been submitted from this browser. Please contact the host if you need a correction.", 409);
  }

  if (typeof data.editKey === "string" && data.editKey) {
    return jsonError("RSVPs can only be submitted once. Please contact the host for corrections.", 409);
  }

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const attending = data.attending;
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const note = typeof data.note === "string" ? data.note.trim() : "";
  const submissionKey = typeof data.submissionKey === "string" ? data.submissionKey : "";

  const partySize = attending === true ? Number(data.partySize ?? 1) : 1;

  if (name.length < 2 || name.length > 80) return jsonError("Please enter a name between 2 and 80 characters.", 400);
  if (typeof attending !== "boolean") return jsonError("Please choose whether you can attend.", 400);
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 10) return jsonError("Please choose between 1 and 10 guests.", 400);
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("Please enter a valid email address.", 400);
  if (!note || note.length > 500) return jsonError("Please include a birthday message for the celebrant (up to 500 characters).", 400);
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(submissionKey)) return jsonError("Please refresh the page and try again.", 400);

  try {
    const supabase = createGuestClient();
    const { error } = await supabase.rpc("save_guest_rsvp", {
      p_guest_name: name,
      p_attending: attending,
      p_email: email,
      p_note: note,
      p_edit_key: submissionKey,
      p_is_update: false,
      p_party_size: partySize
    });

    if (error) {
      if (error.code === "23505") return jsonError("This RSVP has already been submitted. Please contact the host if you need a correction.", 409);
      if (error.message.includes("RSVP_ALREADY_SUBMITTED")) return jsonError("This RSVP has already been submitted. Please contact the host for corrections.", 409);
      if (error.message.includes("RSVP_CLOSED")) return jsonError("RSVPs are now closed. Please contact the host.", 403);
      if (error.message.includes("INVALID_")) return jsonError("Please check your details and try again.", 400);
      return jsonError("We couldn’t save your RSVP right now. Please try again.", 503);
    }

    const response = NextResponse.json(
      { ok: true, editKey: submissionKey },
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
    return jsonError("RSVP service is not configured yet. Please contact the host.", 503);
  }
}
