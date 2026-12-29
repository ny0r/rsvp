import { formatEventDate } from "@/lib/event";
import { createClient } from "@/lib/supabase/server";

// Event date shown when the invitation link is shared. Read from the host's saved details.
export async function getShareDate() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("rsvp_event_settings").select("event_date").eq("id", 1).maybeSingle();
    return formatEventDate(data?.event_date);
  } catch {
    return null;
  }
}

// The celebrant's name as saved on the host page, used in every title.
export async function getCelebrantName() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("rsvp_event_settings").select("celebrant_name").eq("id", 1).maybeSingle();
    return data?.celebrant_name?.trim() || "Jaime";
  } catch {
    return "Jaime";
  }
}
