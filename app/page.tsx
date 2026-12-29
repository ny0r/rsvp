import { Icon } from "@/components/icon";
import Link from "next/link";
import type { Metadata } from "next";
import { RsvpForm, type GuestInvitationSummary } from "@/components/rsvp-form";
import { PublicRsvpForm } from "@/components/public-rsvp-form";
import { createClient } from "@/lib/supabase/server";
import { EventCountdown } from "@/components/event-countdown";
import { InvitationPages } from "@/components/invitation-pages";
import { Envelope } from "@/components/envelope";
import { FlowerBorder } from "@/components/flower-border";
import { GemLogo } from "@/components/gem-logo";
import { CardGemGarden, GemGarden } from "@/components/gem-garden";
import { getCelebrantName, getShareDate } from "@/lib/share-preview";
import { eventPlaceholders, formatEventDate,
  formatEventWeekday, formatEventTime, formatEventTimeInWords, getEventStartsAtIso, isRsvpClosed } from "@/lib/event";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://bday-ni-gem.vercel.app";

export async function generateMetadata(): Promise<Metadata> {
  const shareDate = await getShareDate();
  const siteName = (await getCelebrantName()) + "’s Birthday";
  const OG_TITLE = "You're invited to " + siteName + " 💎";
  const description = shareDate ? shareDate + ". Tap to RSVP." : "Tap to see the details and RSVP.";
  const imageUrl = new URL("/gem-birthday-og", SITE_URL).toString();
  return {
    metadataBase: new URL(SITE_URL),
    title: OG_TITLE,
    description,
    alternates: { canonical: SITE_URL + "/" },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website", url: SITE_URL + "/", title: OG_TITLE, description,
      siteName, locale: "en_PH",
      images: [{ url: imageUrl, width: 1200, height: 630, alt: siteName + " invitation" + (shareDate ? " — " + shareDate : "") }]
    },
    twitter: { card: "summary_large_image", title: OG_TITLE, description, images: [imageUrl] }
  };
}

type HomePageProps = {
  searchParams: Promise<{ invite?: string | string[] }>;
};

// Shrinks front card text that is longer than what comfortably fits, down to 60% of its normal size.
function fitText(text: string | null | undefined, comfortable: number) {
  const length = text?.trim().length ?? 0;
  if (length <= comfortable) return undefined;
  return { zoom: Math.max(0.6, Math.sqrt(comfortable / length)), overflowWrap: "anywhere" as const };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const invitationToken = typeof params.invite === "string" ? params.invite : null;
  const supabase = await createClient();

  let invitation: GuestInvitationSummary | null = null;
  let invitationLookupFailed = false;
  if (invitationToken) {
    if (/^[A-Za-z0-9_-]{43}$/.test(invitationToken)) {
      try {
        const { data, error } = await supabase.rpc("lookup_guest_invitation", {
          p_token: invitationToken
        });
        if (error) {
          invitationLookupFailed = true;
        } else {
          const rows = Array.isArray(data) ? data : [];
          invitation = (rows[0] as GuestInvitationSummary | undefined) ?? null;
        }
      } catch {
        invitationLookupFailed = true;
      }
    }
  }
  const { data: settings } = await supabase
    .from("rsvp_event_settings")
    .select("celebrant_name, event_date, event_time, venue_name, venue_address, rsvp_deadline, dress_code, gift_preference, parking_landmark, host_contact_number")
    .eq("id", 1)
    .maybeSingle();

  // Read separately so the event details still load if these columns haven't been added yet.
  const { data: cover } = await supabase
    .from("rsvp_event_settings")
    .select("cover_badge, cover_headline_1, cover_headline_2, cover_message, cover_closing")
    .eq("id", 1)
    .maybeSingle();

  // Read on its own so the page still loads before the photo column is added.
  const { data: photoRow } = await supabase.from("rsvp_event_settings").select("cover_photo").eq("id", 1).maybeSingle();
  const coverPhoto: string | null = photoRow?.cover_photo ?? null;
  const { data: dressRow } = await supabase.from("rsvp_event_settings").select("dress_code_photo").eq("id", 1).maybeSingle();
  const dressPhoto: string | null = dressRow?.dress_code_photo ?? null;
  const { data: paletteRow } = await supabase.from("rsvp_event_settings").select("palette_colors, palette_photo").eq("id", 1).maybeSingle();
  const paletteColors: string[] = paletteRow?.palette_colors?.split(",") ?? [];
  const palettePhoto: string | null = paletteRow?.palette_photo ?? null;
  // Read on its own so the page still loads before the age column is added.
  const { data: ageRow } = await supabase.from("rsvp_event_settings").select("celebrant_age").eq("id", 1).maybeSingle();
  const age: number | null = ageRow?.celebrant_age ?? null;
  const celebrant = settings?.celebrant_name?.trim() || "Jaime";
  const displayDetails = {
    title: settings?.celebrant_name?.trim() || eventPlaceholders.title,
    date: formatEventDate(settings?.event_date) || eventPlaceholders.date,
    time: formatEventTime(settings?.event_time) || eventPlaceholders.time,
    venue: settings?.venue_name?.trim() || eventPlaceholders.venue,
    address: settings?.venue_address?.trim() || eventPlaceholders.address,
    deadline: formatEventDate(settings?.rsvp_deadline) || eventPlaceholders.deadline
  };
  const countdownTarget = getEventStartsAtIso(settings?.event_date, settings?.event_time);
  const rsvpClosed = isRsvpClosed(settings?.rsvp_deadline, countdownTarget);
  const place = [settings?.venue_name, settings?.venue_address].map((part) => part?.trim()).filter(Boolean).join(", ");
  const mapUrl = place ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(place) : null;
  const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const calendarUrl = countdownTarget
    ? "https://calendar.google.com/calendar/render?" + new URLSearchParams({
        action: "TEMPLATE",
        text: celebrant + "'s Birthday",
        dates: stamp(Date.parse(countdownTarget)) + "/" + stamp(Date.parse(countdownTarget) + 3 * 60 * 60 * 1000),
        location: place
      })
    : null;
  const isComplete = Boolean(
    settings?.celebrant_name?.trim() &&
    settings?.event_date &&
    settings?.event_time &&
    settings?.venue_name?.trim() &&
    settings?.venue_address?.trim() &&
    settings?.rsvp_deadline
  );
  const details = [
    { label: "Date", value: displayDetails.date, icon: "calendar" as const },
    { label: "Time", value: displayDetails.time, icon: "clock" as const },
    { label: "Venue", value: displayDetails.venue, icon: "venue" as const },
    { label: "Address", value: displayDetails.address, icon: "pin" as const },
    { label: "Please reply by", value: displayDetails.deadline, icon: "heart" as const }
  ];
  const contactNumber = settings?.host_contact_number?.trim() || "";
  // Accepts "m.me/name" or a Facebook profile link and turns it into a Messenger link.
  const messengerName = contactNumber.match(/^(?:https?:\/\/)?(?:www\.)?(?:m\.me|facebook\.com)\/([A-Za-z0-9.]+)\/?$/i)?.[1];
  const contactDigits = contactNumber.replace(/\D/g, "");
  const contactHref = messengerName ? "https://m.me/" + messengerName : contactDigits.length >= 7 && contactDigits.length <= 15
    ? "tel:" + contactNumber.replace(/[^\d+]/g, "")
    : null;
  const goodToKnowItems = [
    { label: "Dress code", icon: "shirt" as const, value: settings?.dress_code?.trim() || "", href: null },
    { label: "Gift preference", icon: "gift" as const, value: settings?.gift_preference?.trim() || "", href: null },
    { label: "Parking / landmark", icon: "pin" as const, value: settings?.parking_landmark?.trim() || "", href: null },
    { label: "Host contact", icon: "phone" as const, value: messengerName ? "Message on Messenger" : contactNumber, href: contactHref }
  ].filter((item) => item.value);
  const hasGoodToKnow = Boolean(
    goodToKnowItems.length > 0 || dressPhoto || paletteColors.length > 0 || palettePhoto
  );
  return (
    <main className="site-shell">
      <GemGarden />
      <header className="topbar">
        <a className="brand" href="#invite" aria-label={celebrant + "’s Birthday home"}>
          <GemLogo className="brand-gem" />
          <span>{celebrant}’s Birthday</span>
        </a>
      </header>

      <InvitationPages
        showKnow={hasGoodToKnow}
        invite={
        <>
        <section className="hero" id="top" aria-labelledby="hero-title">
          <Envelope note={<p className="hero-note" style={fitText(cover?.cover_closing, 48)}>{cover?.cover_closing || "A day to remember, shared with you."}</p>}>
            <FlowerBorder />
            {coverPhoto && <img className="invite-photo" src={coverPhoto} alt={"Photo of " + (settings?.celebrant_name?.trim() || "the celebrant")} />}
            <div className="card-group">
              <p style={fitText(cover?.cover_message, 40)}>{cover?.cover_message || "You’re invited to an"}</p>
              <p className="card-party" style={fitText(cover?.cover_headline_1, 22)}>{cover?.cover_headline_1 || "Intimate Dinner Party"}</p>
              <p style={fitText(cover?.cover_headline_2, 40)}>{cover?.cover_headline_2 || "to celebrate"}</p>
              <p className="card-name" id="hero-title" role="heading" aria-level={1} style={fitText(settings?.celebrant_name, 12)}>{settings?.celebrant_name?.trim() || "Jaime"}</p>
              {age && <p>turning {age}</p>}
            </div>
            {(settings?.event_date || settings?.venue_name) && (
              <div className="card-group">
                {formatEventDate(settings?.event_date) && <p><strong>{formatEventWeekday(settings?.event_date)}, {formatEventDate(settings?.event_date)}</strong></p>}
                {formatEventTime(settings?.event_time) && <p>{formatEventTimeInWords(settings?.event_time)}</p>}
                {settings?.venue_name?.trim() && <p style={fitText(settings.venue_name, 28)}>at {settings.venue_name.trim()}</p>}
                {settings?.venue_address?.trim() && <p style={fitText(settings.venue_address, 60)}>{settings.venue_address.trim()}</p>}
              </div>
            )}
            {formatEventDate(settings?.rsvp_deadline) && <p className="card-rsvp">RSVP is a must on or before {formatEventDate(settings?.rsvp_deadline)}.</p>}
          </Envelope>
        </section>
        <footer className="footer">
          <div><GemLogo className="footer-gem" /><span>Made for moments worth celebrating.</span></div>
          <Link href="/admin/login">Host sign in</Link>
        </footer>
        </>
        }
        details={
        <>
        <section className="event-section" aria-labelledby="event-heading">
          <div className="details-card">
            <CardGemGarden variant="details" />
            <div className="section-heading">
              <p className="eyebrow">THE DETAILS</p>
              <h2 id="event-heading">Mark your calendar.</h2>
              {settings?.celebrant_name?.trim() && <p className="page-summary"><strong>{cover?.cover_headline_1 || "Intimate Dinner Party"}</strong><span>for {displayDetails.title}</span></p>}
              <p>Here’s everything you need to know before the confetti flies.</p>
            </div>
            <div className="details-intro">
              <span className="details-stamp" aria-hidden="true"><Icon name="heart" /></span>
              <div>
                <p className="eyebrow">THE INVITATION</p>
                <h3>{displayDetails.title}</h3>
                <p>We’d love to celebrate this special day with you.</p>
              </div>
            </div>
            <div className="details-grid">
              {details.map((item) => (
                <div className="detail-item" key={item.label}>
                  <span className="detail-icon" aria-hidden="true"><Icon name={item.icon} /></span>
                  <div><span className="detail-label">{item.label}</span><strong>{item.value.startsWith("[") ? "To be announced" : item.value}</strong></div>
                </div>
              ))}
            </div>
            {(mapUrl || calendarUrl) && (
              <div className="event-links">
                {mapUrl && <a className="secondary-link" href={mapUrl} target="_blank" rel="noreferrer">Open in Maps</a>}
                {calendarUrl && <a className="secondary-link" href={calendarUrl} target="_blank" rel="noreferrer">Add to Google Calendar</a>}
                {calendarUrl && <a className="secondary-link" href="/calendar">iPhone Calendar</a>}
              </div>
            )}
            {!isComplete && <p className="placeholder-note">Some details are still missing. The host can complete them from the admin dashboard.</p>}
          </div>
        </section>

      <div className="countdown-row">
        <EventCountdown targetIso={countdownTarget} />
      </div>

      <div className="step-actions">
        <a className="secondary-link" href="#invite"><Icon name="left" />Back</a>
        <a className="primary-link" href={hasGoodToKnow ? "#know" : "#rsvp"}>
          {hasGoodToKnow ? "Good to know" : "RSVP"}<Icon name="right" />
        </a>
      </div>
        </>
        }
        know={
        <>
        <section className="good-to-know-section" aria-labelledby="good-to-know-heading">
          <div className="good-to-know-card notes-card">
            <p className="eyebrow">BEFORE YOU COME</p>
            <h2 id="good-to-know-heading">Good to know.</h2>
            {(() => {
              const title = (icon: "shirt" | "palette" | "gift" | "pin" | "phone", label: string) => (
                <span className="note-label"><Icon name={icon} /> {label}</span>
              );
              const [dress, ...others] = ["Dress code", "Gift preference", "Parking / landmark", "Host contact"]
                .map((label) => goodToKnowItems.find((item) => item.label === label));
              return (
                <>
                  {(dress || dressPhoto) && (
                    <div className="info-section">
                      {title("shirt", "Dress code")}
                      {dressPhoto && <img className="dress-photo" src={dressPhoto} alt="Colorway and dress code guide" />}
                      {dress && <strong>{dress.value}</strong>}
                    </div>
                  )}
                  {(paletteColors.length > 0 || palettePhoto) && (
                    <div className="info-section palette">
                      {title("palette", "Color palette")}
                      {paletteColors.length > 0 && <ul>{paletteColors.map((color, index) => <li key={index} style={{ background: color }} role="img" aria-label={color} />)}</ul>}
                      {palettePhoto && <img className="dress-photo" src={palettePhoto} alt="Color palette" />}
                    </div>
                  )}
                  {others.map((item) => item && (
                    <div className="info-section" key={item.label}>
                      {title(item.icon as "gift" | "pin" | "phone", item.label)}
                      {item.href ? <a className="primary-link contact-button" href={item.href}>{item.value}</a> : <strong>{item.value}</strong>}
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        </section>

      <div className="step-actions">
        <a className="secondary-link" href="#details"><Icon name="left" />Back</a>
        <a className="primary-link" href="#rsvp">RSVP<Icon name="right" /></a>
      </div>
        </>
        }
        rsvp={
        <>
      <section className="rsvp-section" id="rsvp" aria-labelledby="rsvp-heading">
        <div className="rsvp-intro">
          <p className="eyebrow">KINDLY REPLY</p>
          <h2 id="rsvp-heading">Will you <em>be there?</em></h2>
        </div>
        <div className="rsvp-panel">
          <CardGemGarden variant="rsvp" />
          {invitationToken ? (
            <RsvpForm invitationToken={invitationToken} invitation={invitation} invitationLookupFailed={invitationLookupFailed} closed={rsvpClosed} contactUrl={process.env.HOST_CONTACT_URL?.startsWith("https://") ? process.env.HOST_CONTACT_URL : null} mapUrl={mapUrl} calendarUrl={calendarUrl} eventDate={displayDetails.date} eventTime={displayDetails.time} venue={displayDetails.venue} deadline={formatEventDate(settings?.rsvp_deadline)} />
          ) : (
            <PublicRsvpForm closed={rsvpClosed} contactUrl={contactHref ?? (process.env.HOST_CONTACT_URL?.startsWith("https://") ? process.env.HOST_CONTACT_URL : null)} mapUrl={mapUrl} calendarUrl={calendarUrl} eventDate={displayDetails.date} eventTime={displayDetails.time} venue={displayDetails.venue} deadline={formatEventDate(settings?.rsvp_deadline)} />
          )}
        </div>
      </section>

      <div className="step-actions" id="rsvp-actions">
        <a className="secondary-link" href="#know"><Icon name="left" />Back</a>
      </div>
        </>
        }
      />
    </main>
  );
}
