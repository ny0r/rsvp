import Link from "next/link";
import type { Metadata } from "next";
import { adminSignOut, deleteRsvp, updateAttendance } from "@/app/admin/actions";
import { DeleteRsvpForm } from "@/components/delete-rsvp-form";
import { requireAdmin } from "@/lib/admin-auth";

type Props = { searchParams: Promise<{ q?: string; status?: string; page?: string; error?: string; success?: string }> };

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };
const PAGE_SIZE = 25;

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default async function AdminPage({ searchParams }: Props) {
  const params = await searchParams;
  const supabase = await requireAdmin();
  const search = (params.q ?? "").trim().slice(0, 80);
  const status = ["yes", "no"].includes(params.status ?? "") ? params.status : "all";
  const page = Math.max(1, Math.min(10_000, Number.parseInt(params.page ?? "1", 10) || 1));

  const makeQuery = () => {
    let query = supabase.from("rsvps").select("id, guest_name, attending, email, note, created_at, updated_at", { count: "exact" });
    if (search) query = query.ilike("guest_name", `%${search.replace(/[\\%_]/g, "\\$&")}%`);
    if (status === "yes") query = query.eq("attending", true);
    if (status === "no") query = query.eq("attending", false);
    return query;
  };

  const [rowsResult, totalResult, yesResult, noResult] = await Promise.all([
    makeQuery().order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase.from("rsvps").select("id", { count: "exact", head: true }),
    supabase.from("rsvps").select("id", { count: "exact", head: true }).eq("attending", true),
    supabase.from("rsvps").select("id", { count: "exact", head: true }).eq("attending", false)
  ]);

  const rows = rowsResult.data ?? [];
  const matchCount = rowsResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(matchCount / PAGE_SIZE));
  const stats = [
    { label: "Total responses", value: totalResult.count ?? 0, tone: "neutral" },
    { label: "Joyfully accepting", value: yesResult.count ?? 0, tone: "lavender" },
    { label: "Regretfully declining", value: noResult.count ?? 0, tone: "rose" }
  ];

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><span className="brand-mark">b.</span><span>the birthday edit</span></Link>
        <div className="admin-top-actions"><span className="admin-chip">HOST DASHBOARD</span><form action={adminSignOut}><button className="text-button" type="submit">Sign out</button></form></div>
      </header>

      <section className="admin-content">
        <div className="admin-heading-row">
          <div><p className="eyebrow">PRIVATE EVENT MANAGEMENT</p><h1>Guest responses</h1><p>Review replies and keep the guest list up to date.</p></div>
          <Link className="secondary-link" href="/">View invitation ↗</Link>
        </div>

        {params.error && <p className="form-message error-message" role="alert">{params.error === "delete" ? "That response could not be deleted." : params.error === "save" ? "That response could not be updated." : "Please check the submitted details."}</p>}
        {params.success === "updated" && <p className="form-message success-message" role="status">Attendance updated.</p>}
        {params.success === "deleted" && <p className="form-message success-message" role="status">RSVP deleted.</p>}
        {rowsResult.error && <p className="form-message error-message" role="alert">Guest responses could not be loaded. Check the Supabase connection and admin policy.</p>}

        <div className="stats-grid">
          {stats.map((item) => <article className={`stat-card stat-${item.tone}`} key={item.label}><span>{item.label}</span><strong>{item.value}</strong></article>)}
        </div>

        <section className="response-section" aria-labelledby="response-heading">
          <div className="response-heading"><div><h2 id="response-heading">All responses</h2><p>{matchCount} matching {matchCount === 1 ? "guest" : "guests"}</p></div></div>
          <form className="filter-bar" action="/admin" method="get">
            <label className="search-field"><span className="sr-only">Search guests by name</span><span aria-hidden="true">⌕</span><input type="search" name="q" defaultValue={search} maxLength={80} placeholder="Search by guest name" /></label>
            <label className="filter-select"><span className="sr-only">Filter by attendance</span><select name="status" defaultValue={status}><option value="all">All responses</option><option value="yes">Attending</option><option value="no">Not attending</option></select></label>
            <button className="filter-button" type="submit">Filter</button>
          </form>

          {rows.length === 0 ? (
            <div className="empty-state"><span aria-hidden="true">♡</span><h3>No responses yet</h3><p>New guest replies will appear here.</p></div>
          ) : (
            <div className="table-wrap">
              <table className="responses-table">
                <thead><tr><th scope="col">Guest</th><th scope="col">Attendance</th><th scope="col">Note</th><th scope="col">Last updated</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td><div className="guest-cell"><strong>{row.guest_name}</strong>{row.email && <a href={`mailto:${row.email}`}>{row.email}</a>}</div></td>
                      <td>
                        <form action={updateAttendance} className="attendance-admin-form">
                          <input type="hidden" name="id" value={row.id} />
                          <select name="attending" defaultValue={row.attending ? "yes" : "no"} aria-label={`Attendance for ${row.guest_name}`}><option value="yes">Attending</option><option value="no">Not attending</option></select>
                          <button className="mini-save" type="submit">Save</button>
                        </form>
                      </td>
                      <td className="note-cell">{row.note || <span className="muted-dash">—</span>}</td>
                      <td className="date-cell">{formatDate(row.updated_at)}</td>
                      <td><DeleteRsvpForm id={row.id} action={deleteRsvp}>Delete</DeleteRsvpForm></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <nav className="pagination" aria-label="Response pages">
            <span>Page {page} of {totalPages}</span>
            <div>
              <Link aria-disabled={page <= 1} className={page <= 1 ? "pagination-disabled" : ""} href={`/admin?${new URLSearchParams({ q: search, status: status ?? "all", page: String(Math.max(1, page - 1)) })}`}>← Previous</Link>
              <Link aria-disabled={page >= totalPages} className={page >= totalPages ? "pagination-disabled" : ""} href={`/admin?${new URLSearchParams({ q: search, status: status ?? "all", page: String(Math.min(totalPages, page + 1)) })}`}>Next →</Link>
            </div>
          </nav>
        </section>
        <p className="admin-privacy-note">This dashboard is restricted to authorized host accounts. Guest contact details are visible only here.</p>
      </section>
    </main>
  );
}
