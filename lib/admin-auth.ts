import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireAdmin() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  const email = typeof data?.claims?.email === "string"
    ? data.claims.email.trim().toLowerCase()
    : null;

  if (error || !userId || !email) redirect("/admin/login");

  // Email allowlist is primary. The previous user-id allowlist remains as
  // a compatibility path for any host already provisioned before migration.
  const { data: hostEmail, error: hostEmailError } = await supabase
    .from("rsvp_host_emails")
    .select("email")
    .eq("email", email)
    .maybeSingle();

  if (hostEmailError) redirect("/admin/login?error=unauthorized");
  if (hostEmail) return supabase;

  const { data: legacyAdmin, error: legacyError } = await supabase
    .from("rsvp_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (legacyError || !legacyAdmin) redirect("/admin/login?error=unauthorized");
  return supabase;
}
