import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

// Quote every cell, and defuse values a spreadsheet would run as a formula.
function cell(value: string | number) {
  const text = String(value);
  const safe = /^\s*[=+\-@]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export async function GET() {
  const supabase = await requireAdmin();
  const { data, error } = await supabase
    .from("rsvps")
    .select("guest_name, attending, party_size, email, note")
    .order("guest_name", { ascending: true });

  if (error) return new Response("The guest list could not be downloaded.", { status: 503 });

  const rows = [
    ["Name", "Attending", "Guests", "Email", "Message"],
    ...(data ?? []).map((row) => [row.guest_name, row.attending ? "Yes" : "No", row.attending ? row.party_size : 0, row.email ?? "", row.note ?? ""])
  ];

  return new Response("\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="guest-list.csv"',
      "Cache-Control": "no-store"
    }
  });
}
