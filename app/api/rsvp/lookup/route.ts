import { NextRequest, NextResponse } from "next/server";
import { createGuestClient } from "@/lib/supabase/guest";

export const runtime = "nodejs";

const SUBMISSION_COOKIE = "birthday_rsvp_submitted";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 5;

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 2_000) {
    return NextResponse.json(
      { error: "The request is too large." },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown = null;
  try {
    const text = await request.text();
    if (text.length > 2_000) {
      return NextResponse.json(
        { error: "The request is too large." },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }
    body = JSON.parse(text);
  } catch {
    // A cookie-backed lookup can proceed without a JSON body.
  }

  const bodyKey = body && typeof body === "object"
    ? (body as Record<string, unknown>).editKey
    : null;
  const editKey = request.cookies.get(SUBMISSION_COOKIE)?.value
    || (typeof bodyKey === "string" ? bodyKey : null);

  if (!editKey) {
    return NextResponse.json(
      { error: "No RSVP has been submitted from this browser." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!/^[A-Za-z0-9_-]{40,64}$/.test(editKey)) {
    return NextResponse.json(
      { error: "The saved RSVP reference is invalid." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = createGuestClient();
    const { data, error } = await supabase.rpc("lookup_public_guest_rsvp", {
      p_edit_key: editKey
    });
    if (error) {
      return NextResponse.json(
        { error: "We couldn’t retrieve that RSVP." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      const response = NextResponse.json(
        { error: "No RSVP was found for that saved reference." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
      response.cookies.set(SUBMISSION_COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0
      });
      return response;
    }

    const response = NextResponse.json(
      { guest_name: row.guest_name, attending: row.attending, party_size: row.party_size },
      { headers: { "Cache-Control": "no-store" } }
    );
    response.cookies.set(SUBMISSION_COOKIE, editKey, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: COOKIE_MAX_AGE
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "RSVP service is not configured yet." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
