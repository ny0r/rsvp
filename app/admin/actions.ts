"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";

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
