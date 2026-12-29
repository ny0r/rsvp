"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null;
}

function adminUrl(result: string) {
  return `/admin?${result}#host-access`;
}

export async function addHostEmail(formData: FormData) {
  const email = normalizeEmail(formData.get("email"));
  if (!email) redirect(adminUrl("error=host-email-invalid"));

  const supabase = await requireAdmin();
  const { error } = await supabase.from("rsvp_host_emails").insert({ email });
  if (error) {
    redirect(adminUrl(error.code === "23505" ? "error=host-email-duplicate" : "error=host-email-add"));
  }

  revalidatePath("/admin");
  redirect(adminUrl("success=host-added"));
}

export async function updateHostEmail(formData: FormData) {
  const oldEmail = normalizeEmail(formData.get("oldEmail"));
  const newEmail = normalizeEmail(formData.get("newEmail"));
  if (!oldEmail || !newEmail) redirect(adminUrl("error=host-email-invalid"));
  if (oldEmail === newEmail) redirect(adminUrl("error=host-email-unchanged"));

  const supabase = await requireAdmin();
  const { data: claims } = await supabase.auth.getClaims();
  const currentEmail = typeof claims?.claims?.email === "string"
    ? claims.claims.email.trim().toLowerCase()
    : null;

  // Renaming the currently signed-in address would immediately revoke its
  // allowlist match. Use the safe add → Auth email change → remove sequence.
  if (currentEmail === oldEmail) redirect(adminUrl("error=host-own-email"));

  const { data, error } = await supabase
    .from("rsvp_host_emails")
    .update({ email: newEmail, updated_at: new Date().toISOString() })
    .eq("email", oldEmail)
    .select("email")
    .maybeSingle();

  if (error) {
    redirect(adminUrl(error.code === "23505" ? "error=host-email-duplicate" : "error=host-email-edit"));
  }
  if (!data) redirect(adminUrl("error=host-email-not-found"));

  revalidatePath("/admin");
  redirect(adminUrl("success=host-updated"));
}

export async function removeHostEmail(formData: FormData) {
  const email = normalizeEmail(formData.get("email"));
  if (!email) redirect(adminUrl("error=host-email-invalid"));

  const supabase = await requireAdmin();
  const { error } = await supabase.from("rsvp_host_emails").delete().eq("email", email);

  if (error) {
    redirect(adminUrl(error.message.includes("LAST_HOST_EMAIL")
      ? "error=host-last"
      : "error=host-email-remove"));
  }

  revalidatePath("/admin");
  redirect(adminUrl("success=host-removed"));
}


function optionalText(value: FormDataEntryValue | null, maxLength: number): string | null | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.trim();
  if (cleaned.length > maxLength) return undefined;
  return cleaned || null;
}

function optionalDate(value: FormDataEntryValue | null): string | null | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.trim();
  if (!cleaned) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleaned);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day
    ? cleaned
    : undefined;
}

function optionalTime(value: FormDataEntryValue | null): string | null | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.trim();
  if (!cleaned) return null;
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(cleaned) ? cleaned : undefined;
}

export async function updateEventSettings(formData: FormData) {
  const celebrantName = optionalText(formData.get("celebrantName"), 100);
  const eventDate = optionalDate(formData.get("eventDate"));
  const eventTime = optionalTime(formData.get("eventTime"));
  const venueName = optionalText(formData.get("venueName"), 120);
  const venueAddress = optionalText(formData.get("venueAddress"), 300);
  const rsvpDeadline = optionalDate(formData.get("rsvpDeadline"));
  const dressCode = optionalText(formData.get("dressCode"), 160);
  const giftPreference = optionalText(formData.get("giftPreference"), 160);
  const parkingLandmark = optionalText(formData.get("parkingLandmark"), 240);
  const hostContactNumber = optionalText(formData.get("hostContactNumber"), 40);

  if (
    celebrantName === undefined ||
    eventDate === undefined ||
    eventTime === undefined ||
    venueName === undefined ||
    venueAddress === undefined ||
    rsvpDeadline === undefined ||
    dressCode === undefined ||
    giftPreference === undefined ||
    parkingLandmark === undefined ||
    hostContactNumber === undefined
  ) {
    redirect("/admin?error=event-invalid#event-settings");
  }

  // The age box is only in the form when the age column exists.
  const ageText = String(formData.get("celebrantAge") ?? "").trim();
  const age = ageText ? Number(ageText) : null;
  if (age !== null && (!Number.isInteger(age) || age < 1 || age > 120)) {
    redirect("/admin?error=event-invalid#event-settings");
  }

  // The wording boxes are only in the form when the saved wording loaded.
  let cover: Record<string, string | null> | null = null;
  if (formData.has("coverBadge")) {
    const coverBadge = optionalText(formData.get("coverBadge"), 60);
    const headline1 = optionalText(formData.get("coverHeadline1"), 40);
    const headline2 = optionalText(formData.get("coverHeadline2"), 40);
    const message = optionalText(formData.get("coverMessage"), 200);
    const closing = optionalText(formData.get("coverClosing"), 100);
    if (coverBadge === undefined || headline1 === undefined || headline2 === undefined || message === undefined || closing === undefined) {
      redirect("/admin?error=event-invalid#event-settings");
    }
    cover = {
      cover_badge: coverBadge,
      cover_headline_1: headline1,
      cover_headline_2: headline2,
      cover_message: message,
      cover_closing: closing
    };
  }

  if (eventDate && rsvpDeadline && rsvpDeadline > eventDate) {
    redirect("/admin?error=event-deadline#event-settings");
  }

  const supabase = await requireAdmin();
  const { error } = await supabase.from("rsvp_event_settings").upsert({
    id: 1,
    celebrant_name: celebrantName,
    event_date: eventDate,
    event_time: eventTime,
    venue_name: venueName,
    venue_address: venueAddress,
    rsvp_deadline: rsvpDeadline,
    dress_code: dressCode,
    gift_preference: giftPreference,
    parking_landmark: parkingLandmark,
    host_contact_number: hostContactNumber,
    updated_at: new Date().toISOString()
  }, { onConflict: "id" });

  if (error) redirect("/admin?error=event-save#event-settings");

  if (formData.has("celebrantAge")) {
    const { error: ageError } = await supabase.from("rsvp_event_settings").update({ celebrant_age: age }).eq("id", 1);
    if (ageError) redirect("/admin?error=event-save#event-settings");
  }

  if (cover) {
    const { error: coverError } = await supabase.from("rsvp_event_settings").update(cover).eq("id", 1);
    if (coverError) redirect("/admin?error=event-wording#event-settings");
  }

  revalidatePath("/", "page");
  revalidatePath("/admin");
  redirect("/admin?success=event-saved#event-settings");
}

export async function updateCoverPhoto(formData: FormData) {
  const remove = formData.get("remove") === "1";
  const photo = formData.get("photo");
  if (!remove && (typeof photo !== "string" || photo.length > 200000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))) {
    redirect("/admin?error=event-photo#event-settings");
  }

  const supabase = await requireAdmin();
  const { data, error } = await supabase.from("rsvp_event_settings")
    .update({ cover_photo: remove ? null : String(photo), updated_at: new Date().toISOString() })
    .eq("id", 1)
    .select("id");
  if (error || !data?.length) redirect("/admin?error=event-photo#event-settings");

  revalidatePath("/", "page");
  revalidatePath("/admin");
  redirect("/admin?success=event-saved#event-settings");
}

export async function updateDressPhoto(formData: FormData) {
  const remove = formData.get("remove") === "1";
  const photo = formData.get("photo");
  if (!remove && (typeof photo !== "string" || photo.length > 300000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))) {
    redirect("/admin?error=event-dress-photo#event-settings");
  }

  const supabase = await requireAdmin();
  const { data, error } = await supabase.from("rsvp_event_settings")
    .update({ dress_code_photo: remove ? null : String(photo), updated_at: new Date().toISOString() })
    .eq("id", 1)
    .select("id");
  if (error || !data?.length) redirect("/admin?error=event-dress-photo#event-settings");

  revalidatePath("/", "page");
  revalidatePath("/admin");
  redirect("/admin?success=event-saved#event-settings");
}

export async function updateOutfit(formData: FormData) {
  const side = formData.get("side") === "gents" ? "gents" : "ladies";
  const remove = formData.get("remove") === "1";
  const photo = formData.get("photo");
  const name = optionalText(formData.get("outfit"), 80);
  const hasPhoto = typeof photo === "string" && photo !== "";
  if (name === undefined || (hasPhoto && (photo.length > 300000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)))) {
    redirect("/admin?error=event-outfit#event-settings");
  }

  const supabase = await requireAdmin();
  const { data, error } = await supabase.from("rsvp_event_settings")
    .update({
      [side + "_outfit"]: name,
      ...(remove ? { [side + "_photo"]: null } : hasPhoto ? { [side + "_photo"]: photo } : {}),
      updated_at: new Date().toISOString()
    })
    .eq("id", 1)
    .select("id");
  if (error || !data?.length) redirect("/admin?error=event-outfit#event-settings");

  revalidatePath("/", "page");
  revalidatePath("/admin");
  redirect("/admin?success=event-saved#event-settings");
}

export async function updatePalette(formData: FormData) {
  const names = formData.getAll("colorName").map((name) => String(name).replace(/,/g, " ").trim().slice(0, 20));
  const rows = formData.getAll("color")
    .map((value, index) => ({ code: String(value).trim().replace(/^#/, "").toUpperCase(), name: names[index] ?? "" }))
    .filter((row) => row.code);
  const colors = rows.map((row) => "#" + row.code);
  const title = String(formData.get("title") ?? "").trim().slice(0, 30);
  const photo = String(formData.get("photo") ?? "");
  const badPhoto = photo !== "" && (photo.length > 300000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo));
  if (badPhoto || colors.length > 8 || colors.some((c) => !/^#[0-9A-F]{6}$/.test(c))) {
    redirect("/admin?error=event-palette#event-settings");
  }

  const supabase = await requireAdmin();
  const { data, error } = await supabase.from("rsvp_event_settings")
    .update({
      palette_title: title,
      palette_colors: colors.join(",") || null,
      palette_names: rows.map((row) => row.name).join(","),
      ...(photo ? { palette_photo: photo } : formData.get("removePhoto") === "1" ? { palette_photo: null } : {}),
      updated_at: new Date().toISOString()
    })
    .eq("id", 1)
    .select("id");
  if (error || !data?.length) redirect("/admin?error=event-palette#event-settings");

  revalidatePath("/", "page");
  revalidatePath("/admin");
  redirect("/admin?success=event-saved#event-settings");
}

export async function updateAttendance(formData: FormData) {
  const id = formData.get("id");
  const attendingValue = formData.get("attending");
  const partySize = Number(formData.get("partySize"));
  if (
    typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id) ||
    !["yes", "no"].includes(String(attendingValue)) ||
    !Number.isInteger(partySize) || partySize < 1 || partySize > 10
  ) {
    redirect("/admin?error=invalid");
  }

  const supabase = await requireAdmin();
  const { error } = await supabase
    .from("rsvps")
    .update({ attending: attendingValue === "yes", party_size: attendingValue === "yes" ? partySize : 0, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) redirect("/admin?error=save");
  revalidatePath("/admin");
  redirect("/admin?success=updated");
}

export async function addGuest(formData: FormData) {
  const name = String(formData.get("guestName") ?? "").trim();
  const attendingValue = String(formData.get("attending"));
  const partySize = Number(formData.get("partySize"));
  if (
    name.length < 2 || name.length > 80 || !["yes", "no"].includes(attendingValue) ||
    !Number.isInteger(partySize) || partySize < 1 || partySize > 10
  ) {
    redirect("/admin?error=invalid");
  }

  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_add_guest", {
    p_guest_name: name,
    p_attending: attendingValue === "yes",
    p_party_size: attendingValue === "yes" ? partySize : 0
  });

  if (error) redirect("/admin?error=add");
  revalidatePath("/admin");
  redirect("/admin?success=added");
}

export async function deleteRsvp(formData: FormData) {
  const id = formData.get("id");
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin?error=invalid");

  const supabase = await requireAdmin();
  const { error } = await supabase.from("rsvps").delete().eq("id", id);
  if (error) redirect("/admin?error=delete");
  revalidatePath("/admin");
  redirect("/admin?success=deleted");
}

export async function adminSignOut() {
  const supabase = await requireAdmin();
  await supabase.auth.signOut();
  redirect("/admin/login");
}


export type CreateGuestInvitationResult =
  | { ok: true; guestName: string; invitationUrl: string }
  | { ok: false; message: string };

export async function createGuestInvitation(formData: FormData): Promise<CreateGuestInvitationResult> {
  const guestNameValue = formData.get("guestName");
  const maxPartySizeValue = Number(formData.get("maxPartySize"));
  const guestName = typeof guestNameValue === "string" ? guestNameValue.trim() : "";

  if (guestName.length < 2 || guestName.length > 80) {
    return { ok: false, message: "Enter a guest name between 2 and 80 characters." };
  }
  if (!Number.isInteger(maxPartySizeValue) || maxPartySizeValue < 1 || maxPartySizeValue > 10) {
    return { ok: false, message: "Choose an invitation limit between 1 and 10 guests." };
  }

  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bday-ni-gem.vercel.app";
  let siteOrigin: string;
  try {
    const parsed = new URL(configuredSiteUrl);
    if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
      throw new Error("The production invitation URL must use HTTPS.");
    }
    siteOrigin = parsed.origin;
  } catch {
    return { ok: false, message: "The site URL is not configured correctly. No invitation was created." };
  }

  const supabase = await requireAdmin();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const createdBy = claims?.claims?.sub;
  if (claimsError || typeof createdBy !== "string") {
    return { ok: false, message: "Your host session could not be verified. Please sign in again." };
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { error } = await supabase.from("rsvp_invitations").insert({
    guest_name: guestName,
    token_hash: tokenHash,
    max_party_size: maxPartySizeValue,
    created_by: createdBy
  });

  if (error) {
    return { ok: false, message: "The invitation could not be created. Please try again." };
  }

  revalidatePath("/admin");
  return {
    ok: true,
    guestName,
    invitationUrl: siteOrigin + "/?invite=" + encodeURIComponent(token)
  };
}

export type RevokeGuestInvitationResult = { ok: true } | { ok: false; message: string };

export async function revokeGuestInvitation(invitationId: string): Promise<RevokeGuestInvitationResult> {
  if (!/^[0-9a-f-]{36}$/i.test(invitationId)) {
    return { ok: false, message: "That invitation could not be identified." };
  }

  const supabase = await requireAdmin();
  const { data, error } = await supabase
    .from("rsvp_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", invitationId)
    .is("redeemed_at", null)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { ok: false, message: "This invitation could not be revoked. It may already have been used or revoked." };
  }

  revalidatePath("/admin");
  return { ok: true };
}
