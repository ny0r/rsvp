"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Admin sign-in must finish on the deployed site. A local development server
// may be stopped before the host opens the email, so localhost is never a
// safe default for a magic-link destination.
const ADMIN_AUTH_SITE_URL = "https://rsvp-meow-7e9e.vercel.app";

export async function requestAdminSignIn(formData: FormData) {
  const rawEmail = formData.get("email");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254) {
    redirect("/admin/login?error=invalid");
  }

  let failed = false;
  try {
    const supabase = await createClient();
    const emailRedirectTo = new URL("/auth/callback?next=/admin", ADMIN_AUTH_SITE_URL).toString();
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
