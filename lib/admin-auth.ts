import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
type AdminAccessStatus = "unauthenticated" | "authorized" | "unauthorized";

async function getAdminAccessStatus(supabase: SupabaseServerClient): Promise<AdminAccessStatus> {
  const { data, error } = await supabase.auth.getClaims();
  const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  const email = typeof data?.claims?.email === "string"
    ? data.claims.email.trim().toLowerCase()
    : null;

  if (error || !userId || !email) return "unauthenticated";

  // Email allowlist is primary. The previous user-id allowlist remains as
  // a compatibility path for any host already provisioned before migration.
  const { data: hostEmail, error: hostEmailError } = await supabase
    .from("rsvp_host_emails")
    .select("email")
    .eq("email", email)
    .maybeSingle();

  if (hostEmailError) return "unauthorized";
  if (hostEmail) return "authorized";

  const { data: legacyAdmin, error: legacyError } = await supabase
    .from("rsvp_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  return !legacyError && legacyAdmin ? "authorized" : "unauthorized";
}

export async function isAuthorizedAdmin(supabase: SupabaseServerClient) {
  return (await getAdminAccessStatus(supabase)) === "authorized";
}

export async function requireAdmin() {
  const supabase = await createClient();
  const status = await getAdminAccessStatus(supabase);

  if (status === "unauthenticated") redirect("/admin/login");
  if (status === "unauthorized") redirect("/admin/login?error=unauthorized");

  return supabase;
}
