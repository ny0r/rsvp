import { formatEventDate, formatEventTime } from "@/lib/event";
import { createClient } from "@/lib/supabase/server";

// Date, time and venue shown when the invitation link is shared. Read from the host's saved details.
export async function getShareSummary() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("rsvp_event_settings").select("event_date, event_time, venue_name").eq("id", 1).maybeSingle();
    return {
      date: formatEventDate(data?.event_date),
      line: [formatEventDate(data?.event_date), formatEventTime(data?.event_time), data?.venue_name?.trim()].filter(Boolean).join(" · ")
    };
  } catch {
    return { date: null, line: "" };
  }
}
