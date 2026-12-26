import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireAdmin() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;

  if (error || !userId) redirect("/admin/login");

  // This table exposes only the signed-in user's own allowlist row via RLS.
  const { data: admin, error: adminError } = await supabase
    .from("rsvp_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (adminError || !admin) redirect("/admin/login?error=unauthorized");
  return supabase;
}
