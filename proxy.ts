import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Refresh the cookie session on the public invitation too, so a host can
  // move between the invitation and dashboard without an expired/stale token.
  matcher: ["/", "/admin/:path*", "/auth/:path*"]
};
