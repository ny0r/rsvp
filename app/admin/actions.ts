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

export async function updateAttendance(formData: FormData) {
  const id = formData.get("id");
  const attendingValue = formData.get("attending");
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id) || !["yes", "no"].includes(String(attendingValue))) {
    redirect("/admin?error=invalid");
  }

  const supabase = await requireAdmin();
  const { error } = await supabase
    .from("rsvps")
    .update({ attending: attendingValue === "yes", updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) redirect("/admin?error=save");
  revalidatePath("/admin");
  redirect("/admin?success=updated");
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
