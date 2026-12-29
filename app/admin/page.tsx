import { Icon } from "@/components/icon";
import Link from "next/link";
import type { Metadata } from "next";
import {
  addGuest,
  addHostEmail,
  adminSignOut,
  deleteRsvp,
  removeHostEmail,
  updateAttendance,
  updateEventSettings,
  updateHostEmail
} from "@/app/admin/actions";
import { DeleteHostEmailForm } from "@/components/delete-host-email-form";
import { CopyInviteButton } from "@/components/copy-invite-button";
import { ShareInviteButton } from "@/components/share-invite-button";
import { DeleteRsvpForm } from "@/components/delete-rsvp-form";
import { GemLogo } from "@/components/gem-logo";
import { InvitationManager, type ManagedGuestInvitation } from "@/components/invitation-manager";
import { DatePicker, TimePicker } from "@/components/picker";
import { requireAdmin } from "@/lib/admin-auth";
import { daysLeftToReply } from "@/lib/event";
import { SavedDialog } from "@/components/saved-dialog";
import { PhotoEditor } from "@/components/photo-editor";
import { PaletteEditor } from "@/components/palette-editor";
import { readPalette } from "@/lib/palette";
import { DressPhotoEditor } from "@/components/dress-photo-editor";

type Props = {
  searchParams: Promise<{
    q?: string;
    status?: string;
    page?: string;
    error?: string;
    success?: string;
  }>
};

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };
const PAGE_SIZE = 25;

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(value));
}

function hostErrorMessage(error?: string) {
  switch (error) {
    case "host-email-invalid": return "Enter a valid email address.";
    case "host-email-duplicate": return "That email address is already on the host list.";
    case "host-email-add": return "That host email could not be added.";
    case "host-email-edit": return "That host email could not be updated.";
    case "host-email-unchanged": return "Enter a different email address.";
    case "host-email-not-found": return "That host email is no longer on the list.";
    case "host-email-remove": return "That host email could not be removed.";
    case "host-last": return "You cannot remove the final host address. Add another host first.";
    case "host-own-email": return "For your own sign-in address, add the replacement first, update your Supabase Auth email, sign in with the new address, then remove the old address.";
    default: return null;
  }
}

export default async function AdminPage({ searchParams }: Props) {
  const params = await searchParams;
  const supabase = await requireAdmin();
  const search = (params.q ?? "").trim().slice(0, 80);
  const status = ["yes", "no"].includes(params.status ?? "") ? params.status : "all";
  const page = Math.max(1, Math.min(10_000, Number.parseInt(params.page ?? "1", 10) || 1));

  const makeQuery = () => {
    let query = supabase.from("rsvps").select("id, guest_name, attending, email, note, party_size, created_at, updated_at", { count: "exact" });
    if (search) query = query.ilike("guest_name", `%${search.replace(/[\\%_]/g, "\\$&")}%`);
    if (status === "yes") query = query.eq("attending", true);
    if (status === "no") query = query.eq("attending", false);
    return query;
  };

  const [rowsResult, totalResult, yesResult, noResult, hostEmailsResult, eventSettingsResult, invitationsResult] = await Promise.all([
    makeQuery().order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase.from("rsvps").select("id", { count: "exact", head: true }),
    supabase.from("rsvps").select("id", { count: "exact", head: true }).eq("attending", true),
    supabase.from("rsvps").select("id", { count: "exact", head: true }).eq("attending", false),
    supabase.from("rsvp_host_emails").select("email, created_at").order("email", { ascending: true }),
    supabase.from("rsvp_event_settings")
      .select("celebrant_name, event_date, event_time, venue_name, venue_address, rsvp_deadline, dress_code, gift_preference, parking_landmark, host_contact_number")
      .eq("id", 1)
      .maybeSingle(),
    supabase.from("rsvp_invitations")
      .select("id, guest_name, max_party_size, created_at, redeemed_at, revoked_at")
      .order("created_at", { ascending: false })
      .limit(100)
  ]);
  const coverResult = await supabase.from("rsvp_event_settings")
    .select("cover_badge, cover_headline_1, cover_headline_2, cover_message, cover_closing")
    .eq("id", 1)
    .maybeSingle();
  const coverText = coverResult.data;
  const photoResult = await supabase.from("rsvp_event_settings").select("cover_photo").eq("id", 1).maybeSingle();
  const coverPhoto: string | null = photoResult.data?.cover_photo ?? null;
  const ageResult = await supabase.from("rsvp_event_settings").select("celebrant_age").eq("id", 1).maybeSingle();
  const dressResult = await supabase.from("rsvp_event_settings").select("dress_code_photo").eq("id", 1).maybeSingle();
  const dressPhoto: string | null = dressResult.data?.dress_code_photo ?? null;
  const outfitResult = await supabase.from("rsvp_event_settings").select("ladies_photo, ladies_outfit, gents_photo, gents_outfit").eq("id", 1).maybeSingle();
  const outfit = outfitResult.data;
  const paletteResult = await supabase.from("rsvp_event_settings").select("palette_title, palette_colors, palette_names, palette_photo").eq("id", 1).maybeSingle();

  const rows = rowsResult.data ?? [];
  const hostEmails = hostEmailsResult.data ?? [];
  const invitations = (invitationsResult.data ?? []) as ManagedGuestInvitation[];
  const eventSettings = eventSettingsResult.data;
  const matchCount = rowsResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(matchCount / PAGE_SIZE));
  const stats = [
    { label: "Total responses", value: totalResult.count ?? 0, tone: "neutral" },
    { label: "Joyfully accepting", value: yesResult.count ?? 0, tone: "lavender" },
    { label: "Regretfully declining", value: noResult.count ?? 0, tone: "rose" },
    { label: "Days left to reply", value: daysLeftToReply(eventSettings?.rsvp_deadline), tone: "neutral" }
  ];

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><GemLogo className="brand-gem" /><span>{eventSettings?.celebrant_name?.trim() || "Jaime"}’s Birthday</span></Link>
        <div className="admin-top-actions"><span className="admin-chip">HOST DASHBOARD</span><form action={adminSignOut}><button className="text-button" type="submit">Sign out</button></form></div>
      </header>

      <section className="admin-content">
        <div className="admin-heading-row">
          <div><p className="eyebrow">PRIVATE EVENT MANAGEMENT</p><h1>Guest responses</h1><p>Review replies and keep the guest list up to date.</p></div>
          <div className="admin-top-actions admin-heading-actions"><ShareInviteButton name={eventSettings?.celebrant_name?.trim() || "Jaime"} /><CopyInviteButton /><a className="secondary-link" href="/admin/export" download>Download guest list</a><Link className="secondary-link" href="/">View invitation</Link></div>
        </div>

        {params.error && !params.error.startsWith("host-") && !params.error.startsWith("event-") && <p className="form-message error-message" role="alert">{params.error === "delete" ? "That response could not be deleted." : params.error === "add" ? "That guest could not be added. Check that the add-guest migration has been run in Supabase." : params.error === "save" ? "That response could not be updated." : "Please check the submitted details."}</p>}
        {params.success === "updated" && <p className="form-message success-message" role="status">Response updated.</p>}
        {params.success === "added" && <p className="form-message success-message" role="status">Guest added.</p>}
        {params.success === "deleted" && <p className="form-message success-message" role="status">RSVP deleted.</p>}
        {rowsResult.error && <p className="form-message error-message" role="alert">Guest responses could not be loaded. Check the Supabase connection and admin policy.</p>}
        {invitationsResult.error && <p className="form-message error-message" role="alert">Guest invitations could not be loaded. Check the individual invitation migration and host access policy.</p>}


        <div className="stats-grid">
          {stats.map((item) => <article className={`stat-card stat-${item.tone}`} key={item.label}><span>{item.label}</span><strong>{item.value}</strong></article>)}
        </div>

        <section className="response-section" aria-labelledby="response-heading">
          <div className="response-heading"><div><h2 id="response-heading">All responses</h2><p>{matchCount} matching {matchCount === 1 ? "guest" : "guests"}</p></div></div>
          <details className="add-guest">
            <summary className="secondary-link">＋ Add guest</summary>
            <form action={addGuest} className="add-guest-form">
              <input name="guestName" required minLength={2} maxLength={80} placeholder="Guest name" aria-label="Guest name" />
              <label className="filter-select"><span className="sr-only">Attendance</span><select name="attending" defaultValue="yes"><option value="yes">Attending</option><option value="no">Not attending</option></select></label>
              <input type="hidden" name="partySize" value="1" />
              <button className="filter-button" type="submit">Add</button>
            </form>
          </details>
          <form className="filter-bar" action="/admin" method="get">
            <label className="search-field"><span className="sr-only">Search guests by name</span><span aria-hidden="true"><Icon name="search" /></span><input type="search" name="q" defaultValue={search} maxLength={80} placeholder="Search by guest name" /></label>
            <label className="filter-select"><span className="sr-only">Filter by attendance</span><select name="status" defaultValue={status}><option value="all">All responses</option><option value="yes">Attending</option><option value="no">Not attending</option></select></label>
            <button className="secondary-link" type="submit">Filter</button>
          </form>

          {rows.length === 0 ? (
            search || status !== "all" ? (
              <div className="empty-state"><span aria-hidden="true"><Icon name="search" /></span><h3>No matching guests</h3><p>Try another name or show every response.</p><Link className="secondary-link" href="/admin">Clear filters</Link></div>
            ) : (
              <div className="empty-state"><span aria-hidden="true"><Icon name="heart" /></span><h3>No responses yet</h3><p>Share your invitation link. Replies will appear here.</p><CopyInviteButton /></div>
            )
          ) : (
            <div className="table-wrap">
              <table className="responses-table">
                <thead><tr><th scope="col">Guest</th><th scope="col">Attendance</th><th scope="col">Message for celebrant</th><th scope="col">Last updated</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td><div className="guest-cell"><strong>{row.guest_name}</strong>{row.email && <a href={`mailto:${row.email}`}>{row.email}</a>}</div></td>
                      <td data-label="Attendance">
                        <form action={updateAttendance} className="attendance-admin-form">
                          <input type="hidden" name="id" value={row.id} />
                          <select name="attending" defaultValue={row.attending ? "yes" : "no"} aria-label={`Attendance for ${row.guest_name}`}><option value="yes">Attending</option><option value="no">Not attending</option></select>
                          <input type="hidden" name="partySize" value="1" />
                          <button className="mini-save" type="submit">Save</button>
                        </form>
                      </td>
                      <td className="note-cell" data-label="Message">{row.note || <span className="muted-dash">—</span>}</td>
                      <td className="date-cell" data-label="Updated">{formatDate(row.updated_at)}</td>
                      <td><DeleteRsvpForm id={row.id} action={deleteRsvp}>Delete</DeleteRsvpForm></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(totalPages > 1 || page > 1) && (
            <nav className="pagination" aria-label="Response pages">
              <span>Page {page} of {totalPages}</span>
              <div>
                <Link aria-disabled={page <= 1} className={page <= 1 ? "pagination-disabled" : ""} href={`/admin?${new URLSearchParams({ q: search, status: status ?? "all", page: String(Math.max(1, page - 1)) })}`}>Previous</Link>
                <Link aria-disabled={page >= totalPages} className={page >= totalPages ? "pagination-disabled" : ""} href={`/admin?${new URLSearchParams({ q: search, status: status ?? "all", page: String(Math.min(totalPages, page + 1)) })}`}>Next</Link>
              </div>
            </nav>
          )}
        </section>
        <InvitationManager invitations={invitations} />

        <details className="response-section event-settings-section admin-fold" id="event-settings" open={Boolean(params.error?.startsWith("event-") || params.success === "event-saved" || eventSettingsResult.error)}>
          <summary>
            <div><h2 id="event-settings-heading">Invitation and event details</h2><span className="fold-note">Front page wording, date, venue and more</span></div>
            <span className="fold-arrow" aria-hidden="true" />
          </summary>
          {params.error === "event-invalid" && <p className="form-message error-message" role="alert">Please check the event details. Text may be too long, or a date or time may be invalid.</p>}
          {params.error === "event-deadline" && <p className="form-message error-message" role="alert">The RSVP deadline must be on or before the event date.</p>}
          {params.error === "event-wording" && <p className="form-message error-message" role="alert">Event details were saved, but the front page wording was not. Please try again.</p>}
          {coverResult.error && <p className="form-message error-message" role="alert">The front page wording could not be loaded. Run the editable cover text migration in Supabase.</p>}
          {params.error === "event-save" && <p className="form-message error-message" role="alert">Event details could not be saved. Please try again.</p>}
          {params.success === "event-saved" && <SavedDialog title="Saved!" message="Your invitation has been updated." />}
          {eventSettingsResult.error && <p className="form-message error-message" role="alert">Event details could not be loaded. Check the event settings migration and public read policy.</p>}
          {params.error === "event-photo" && <p className="form-message error-message" role="alert">The photo could not be saved. Save your event details once, then try the photo again.</p>}
          {photoResult.error
            ? <p className="form-message error-message" role="alert">To add a front page photo, run the cover photo SQL in Supabase first.</p>
            : <PhotoEditor key={coverPhoto?.length ?? 0} photo={coverPhoto} />}
          {params.error === "event-dress-photo" && <p className="form-message error-message" role="alert">The dress code photo could not be saved. Save your event details once, then try again.</p>}
          {params.error === "event-outfit" && <p className="form-message error-message" role="alert">The outfit could not be saved. Save your event details once, then try again.</p>}
          {outfitResult.error ? (
            <>
              <p className="form-message error-message" role="alert">To add the Ladies and Gentlemen photos, run the outfit guide SQL in Supabase first.</p>
              {!dressResult.error && <DressPhotoEditor key={dressPhoto?.length ?? 0} photo={dressPhoto} />}
            </>
          ) : (
            <>
              <DressPhotoEditor key={"ladies" + (outfit?.ladies_photo?.length ?? 0) + (outfit?.ladies_outfit ?? "")} photo={outfit?.ladies_photo ?? null} outfit={{ side: "ladies", title: "Ladies", name: outfit?.ladies_outfit ?? "" }} />
              <DressPhotoEditor key={"gents" + (outfit?.gents_photo?.length ?? 0) + (outfit?.gents_outfit ?? "")} photo={outfit?.gents_photo ?? null} outfit={{ side: "gents", title: "Gentlemen", name: outfit?.gents_outfit ?? "" }} />
            </>
          )}
          {params.error === "event-palette" && <p className="form-message error-message" role="alert">The palette could not be saved. Use 6-digit hex codes, up to 8.</p>}
          {paletteResult.error
            ? <p className="form-message error-message" role="alert">To edit the color palette names, run the color names SQL in Supabase first.</p>
            : <PaletteEditor key={JSON.stringify(readPalette(paletteResult.data)) + (paletteResult.data?.palette_photo?.length ?? 0)} palette={readPalette(paletteResult.data)} photo={paletteResult.data?.palette_photo ?? null} />}
          <form action={updateEventSettings} className="event-settings-form">
            <div className="event-settings-grid">
              {!coverResult.error && (
                <>
                  <p className="event-settings-help event-settings-wide"><strong>Front page wording.</strong> Leave a box empty to use the usual text.</p>
                  {/* The front card has no top label. The save action expects this name with the other wording boxes. */}
                  <input type="hidden" name="coverBadge" value="" />
                  <div className="event-settings-field">
                    <label htmlFor="coverHeadline1">Party name</label>
                    <input id="coverHeadline1" name="coverHeadline1" type="text" maxLength={40} defaultValue={coverText?.cover_headline_1 ?? ""} placeholder="Intimate Dinner Party" />
                  </div>
                  <div className="event-settings-field">
                    <label htmlFor="coverHeadline2">Line above the celebrant’s name</label>
                    <input id="coverHeadline2" name="coverHeadline2" type="text" maxLength={40} defaultValue={coverText?.cover_headline_2 ?? ""} placeholder="to celebrate" />
                  </div>
                  <div className="event-settings-field">
                    <label htmlFor="coverClosing">Closing line</label>
                    <input id="coverClosing" name="coverClosing" type="text" maxLength={100} defaultValue={coverText?.cover_closing ?? ""} placeholder="A day to remember, shared with you." />
                  </div>
                  <div className="event-settings-field event-settings-wide">
                    <label htmlFor="coverMessage">Line above the party name</label>
                    <textarea id="coverMessage" name="coverMessage" rows={2} maxLength={200} defaultValue={coverText?.cover_message ?? ""} placeholder="You’re invited to an" />
                  </div>
                  <p className="event-settings-help event-settings-wide"><strong>Event details.</strong></p>
                </>
              )}
              <div className="event-settings-field">
                <label htmlFor="event-celebrant-name">Birthday celebrant’s name</label>
                <input id="event-celebrant-name" name="celebrantName" type="text" maxLength={100} defaultValue={eventSettings?.celebrant_name ?? ""} placeholder="e.g. Alex" />
              </div>
              {!ageResult.error && (
                <div className="event-settings-field">
                  <label htmlFor="event-celebrant-age">Age they are turning</label>
                  <input id="event-celebrant-age" name="celebrantAge" type="number" min={1} max={120} defaultValue={ageResult.data?.celebrant_age ?? ""} placeholder="e.g. 31" />
                </div>
              )}
              <div className="event-settings-field">
                <label htmlFor="event-date">Event date</label>
                <DatePicker id="event-date" name="eventDate" defaultValue={eventSettings?.event_date ?? ""} />
              </div>
              <div className="event-settings-field">
                <label htmlFor="event-time">Event time</label>
                <TimePicker id="event-time" name="eventTime" defaultValue={(eventSettings?.event_time ?? "").slice(0, 5)} />
                <span className="event-settings-help">Philippine time (PHT).</span>
              </div>
              <div className="event-settings-field">
                <label htmlFor="event-venue-name">Venue name</label>
                <input id="event-venue-name" name="venueName" type="text" maxLength={120} defaultValue={eventSettings?.venue_name ?? ""} placeholder="Enter the venue name" />
              </div>
              <div className="event-settings-field event-settings-wide">
                <label htmlFor="event-venue-address">Full venue address</label>
                <textarea id="event-venue-address" name="venueAddress" rows={2} maxLength={300} defaultValue={eventSettings?.venue_address ?? ""} placeholder="Enter the complete address" />
              </div>
              <div className="event-settings-field">
                <label htmlFor="event-dress-code">Dress code</label>
                <input id="event-dress-code" name="dressCode" type="text" maxLength={160} defaultValue={eventSettings?.dress_code ?? ""} />
              </div>
              <div className="event-settings-field">
                <label htmlFor="event-gift-preference">Gift preference</label>
                <input id="event-gift-preference" name="giftPreference" type="text" maxLength={160} defaultValue={eventSettings?.gift_preference ?? ""} />
              </div>
              {/* Parking was removed from the invitation; saving clears any old value. */}
              <input type="hidden" name="parkingLandmark" value="" />
              <div className="event-settings-field">
                <label htmlFor="event-host-contact-number">Host contact (Messenger link or phone)</label>
                <input id="event-host-contact-number" name="hostContactNumber" type="text" maxLength={40} autoComplete="off" placeholder="m.me/yourusername" defaultValue={eventSettings?.host_contact_number ?? ""} />
              </div>
              <div className="event-settings-field">
                <label htmlFor="event-rsvp-deadline">Please reply by</label>
                <DatePicker id="event-rsvp-deadline" name="rsvpDeadline" defaultValue={eventSettings?.rsvp_deadline ?? ""} />
              </div>
            </div>
            <div className="event-settings-actions">
              <p>Save your changes at any time. The countdown starts once both the event date and time are set.</p>
              <button className="filter-button event-save-button" type="submit">Save invitation</button>
            </div>
          </form>
        </details>

        <details className="response-section host-access-section admin-fold" id="host-access" open={Boolean(params.error?.startsWith("host-") || params.success?.startsWith("host-") || hostEmailsResult.error)}>
          <summary>
            <div><h2 id="host-access-heading">Host email addresses</h2><span className="fold-note">{hostEmails.length} authorized {hostEmails.length === 1 ? "address" : "addresses"}</span></div>
            <span className="fold-arrow" aria-hidden="true" />
          </summary>

          {hostErrorMessage(params.error) && <p className="form-message error-message" role="alert">{hostErrorMessage(params.error)}</p>}
          {params.success === "host-added" && <p className="form-message success-message" role="status">Host email added.</p>}
          {params.success === "host-updated" && <p className="form-message success-message" role="status">Host email updated.</p>}
          {params.success === "host-removed" && <p className="form-message success-message" role="status">Host access removed.</p>}
          {hostEmailsResult.error && <p className="form-message error-message" role="alert">Host addresses could not be loaded. Check the host-email migration and access policies.</p>}

          <form action={addHostEmail} className="host-email-add">
            <div className="host-email-field">
              <label htmlFor="new-host-email">Add a host email</label>
              <input id="new-host-email" name="email" type="email" maxLength={254} autoComplete="email" placeholder="host@example.com" required />
            </div>
            <button className="filter-button host-add-button" type="submit">Add host <span aria-hidden="true">＋</span></button>
          </form>

          <p className="host-access-hint">
            Only addresses on this list can access the host dashboard. Each address must also have a confirmed user account under Supabase Authentication → Users. Public sign-up remains disabled.
          </p>

          <div className="host-email-list">
            {hostEmails.length === 0 ? (
              <div className="host-empty-state">No additional host addresses have been added yet.</div>
            ) : hostEmails.map((host) => (
              <article className="host-email-item" key={host.email}>
                <details>
                  <summary>
                    <span className="host-email-address">{host.email}</span>
                    <span className="host-edit-label"><span className="when-closed">Edit</span><span className="when-open">Cancel</span></span>
                  </summary>
                  <form action={updateHostEmail} className="host-email-edit">
                    <input type="hidden" name="oldEmail" value={host.email} />
                    <label htmlFor={`edit-host-${host.email}`}>New email address</label>
                    <input id={`edit-host-${host.email}`} name="newEmail" type="email" maxLength={254} defaultValue={host.email} required />
                    <button className="mini-save host-save-button" type="submit">Save address</button>
                  </form>
                </details>
                <DeleteHostEmailForm email={host.email} action={removeHostEmail} />
              </article>
            ))}
          </div>

          <p className="host-access-footnote">
            When changing an existing host's address, update that person's email in Supabase Auth and then edit the matching allowlist entry. For your own address, add the replacement first, update Auth, sign in with the new address, then remove the old one. The final host address cannot be removed.
          </p>
        </details>

        <p className="admin-privacy-note">This dashboard is restricted to authorized host accounts. Guest contact details are visible only here.</p>
      </section>
    </main>
  );
}
