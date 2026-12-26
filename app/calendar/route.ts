import { getEventStartsAtIso } from "@/lib/event";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const escape = (text: string) => text.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, "");

// Calendar file for Apple Calendar, Outlook and other apps.
export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("rsvp_event_settings")
    .select("celebrant_name, event_date, event_time, venue_name, venue_address")
    .eq("id", 1)
    .maybeSingle();

  const startsAt = getEventStartsAtIso(data?.event_date, data?.event_time);
  if (!startsAt) return new Response("The event date and time are not set yet.", { status: 404 });

  const start = Date.parse(startsAt);
  const place = [data?.venue_name, data?.venue_address].map((part) => part?.trim()).filter(Boolean).join(", ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gem's Birthday//RSVP//EN",
    "BEGIN:VEVENT",
    "UID:birthday-rsvp@bday-ni-gem.vercel.app",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(start),
    "DTEND:" + stamp(start + 3 * 60 * 60 * 1000),
    "SUMMARY:" + escape((data?.celebrant_name?.trim() || "Gem") + "'s Birthday"),
    "LOCATION:" + escape(place),
    "END:VEVENT",
    "END:VCALENDAR"
  ];

  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="gems-birthday.ics"',
      "Cache-Control": "no-store"
    }
  });
}
