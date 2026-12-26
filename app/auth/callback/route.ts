import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const requestedNext = request.nextUrl.searchParams.get("next") || "/admin";
  const candidate = new URL(requestedNext, request.nextUrl.origin);
  const safeNext = candidate.origin === request.nextUrl.origin
    ? candidate
    : new URL("/admin", request.nextUrl.origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(safeNext, noStore);
  }

  return NextResponse.redirect(new URL("/admin/login?error=callback", request.url), noStore);
}
