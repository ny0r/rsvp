import { NextResponse } from "next/server";
import { createGuestClient } from "@/lib/supabase/guest";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 2_000) {
    return NextResponse.json(
      { error: "The request is too large." },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Please provide your private edit key." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const editKey = body && typeof body === "object"
    ? (body as Record<string, unknown>).editKey
    : null;
  if (typeof editKey !== "string" || !/^[A-Za-z0-9_-]{40,64}$/.test(editKey)) {
    return NextResponse.json(
      { error: "That edit key is not valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = createGuestClient();
    const { data, error } = await supabase.rpc("lookup_guest_rsvp", { p_edit_key: editKey });
    if (error) {
      return NextResponse.json(
        { error: "We couldn’t retrieve that RSVP." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return NextResponse.json(
        { error: "No RSVP was found for that key." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(row, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: "RSVP service is not configured yet." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
