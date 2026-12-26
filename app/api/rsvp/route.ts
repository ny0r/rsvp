import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createGuestClient } from "@/lib/supabase/guest";

export const runtime = "nodejs";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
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

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const attending = data.attending;
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const note = typeof data.note === "string" ? data.note.trim() : "";
  const editKey = typeof data.editKey === "string" ? data.editKey : "";

  if (name.length < 2 || name.length > 80) return jsonError("Please enter a name between 2 and 80 characters.", 400);
  if (typeof attending !== "boolean") return jsonError("Please choose whether you can attend.", 400);
  if (email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return jsonError("Please enter a valid email address.", 400);
  if (note.length > 500) return jsonError("Please keep your note under 500 characters.", 400);
  if (editKey && !/^[A-Za-z0-9_-]{40,64}$/.test(editKey)) return jsonError("That edit key is not valid.", 400);

  const isUpdate = Boolean(editKey);
  const keyForSave = isUpdate ? editKey : randomBytes(32).toString("base64url");

  try {
    const supabase = createGuestClient();
    const { error } = await supabase.rpc("save_guest_rsvp", {
      p_guest_name: name,
      p_attending: attending,
      p_email: email || null,
      p_note: note || null,
      p_edit_key: keyForSave,
      p_is_update: isUpdate
    });

    if (error) {
      if (error.message.includes("RSVP_NOT_FOUND")) return jsonError("We couldn’t find an RSVP for that edit key. Check the key and try again.", 404);
      if (error.message.includes("INVALID_")) return jsonError("Please check your details and try again.", 400);
      return jsonError("We couldn’t save your RSVP right now. Please try again.", 503);
    }

    return NextResponse.json(
      { ok: true, updated: isUpdate, editKey: keyForSave },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return jsonError("RSVP service is not configured yet. Please contact the host.", 503);
  }
}
