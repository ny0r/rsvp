"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requestAdminSignIn(formData: FormData) {
  const rawEmail = formData.get("email");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    redirect("/admin/login?error=invalid");
  }

  let failed = false;
  try {
    const supabase = await createClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const emailRedirectTo = new URL("/auth/callback?next=/admin", siteUrl).toString();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo, shouldCreateUser: false }
    });
    failed = Boolean(error);
  } catch {
    failed = true;
  }

  // Use the same public message for unknown and unauthorized addresses.
  redirect(failed ? "/admin/login?error=send" : "/admin/login?sent=1");
}
