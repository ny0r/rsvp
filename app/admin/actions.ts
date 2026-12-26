"use server";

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

  if (
    celebrantName === undefined ||
    eventDate === undefined ||
    eventTime === undefined ||
    venueName === undefined ||
    venueAddress === undefined ||
    rsvpDeadline === undefined
  ) {
    redirect("/admin?error=event-invalid#event-settings");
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
    updated_at: new Date().toISOString()
  }, { onConflict: "id" });

  if (error) redirect("/admin?error=event-save#event-settings");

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
    .update({ attending: attendingValue === "yes", party_size: partySize, updated_at: new Date().toISOString() })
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
    p_party_size: partySize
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
