"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAuthorizedAdmin } from "@/lib/admin-auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function adminPasswordSignIn(formData: FormData) {
  const rawEmail = formData.get("email");
  const rawPassword = formData.get("password");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";

  if (!EMAIL_PATTERN.test(email) || email.length > 254 || !password || password.length > 1024) {
    redirect("/admin/login?error=invalid");
  }

  const supabase = await createClient();
  let signInFailed = false;

  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    signInFailed = Boolean(error);
  } catch {
    signInFailed = true;
  }

  if (signInFailed) {
    redirect("/admin/login?error=credentials");
  }

  // A valid Supabase account is not automatically an app admin. Check the
  // protected host-email allowlist after authentication and clear the local
  // session immediately when the account is not authorized.
  let authorized = false;
  try {
    authorized = await isAuthorizedAdmin(supabase);
  } catch {
    authorized = false;
  }

  if (!authorized) {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/admin/login?error=unauthorized");
  }

  redirect("/admin");
}
