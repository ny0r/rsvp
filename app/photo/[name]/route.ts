import { photoColumns, photoVersion, type PhotoName } from "@/lib/photos";
import { createGuestClient } from "@/lib/supabase/guest";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!Object.hasOwn(photoColumns, name)) return new Response("Not found", { status: 404 });
  const column = photoColumns[name as PhotoName];
  const { data } = await createGuestClient().from("rsvp_event_settings").select(column).eq("id", 1).maybeSingle();
  const stored = (data as Record<string, string | null> | null)?.[column];
  const match = stored?.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!stored || !match) return new Response("Not found", { status: 404 });

  // Only the address of the current photo may be kept; an outdated one is always re-checked.
  const current = new URL(request.url).searchParams.get("v") === photoVersion(stored);
  return new Response(Buffer.from(match[2], "base64"), {
    headers: {
      "Content-Type": match[1],
      "Cache-Control": current ? "public, max-age=31536000, s-maxage=31536000, immutable" : "no-store"
    }
  });
}
