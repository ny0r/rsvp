import Link from "next/link";
import { RsvpForm } from "@/components/rsvp-form";
import { createClient } from "@/lib/supabase/server";
import { EventCountdown } from "@/components/event-countdown";
import { GemLogo } from "@/components/gem-logo";
import { eventPlaceholders, formatEventDate, formatEventTime, getEventStartsAtIso } from "@/lib/event";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("rsvp_event_settings")
    .select("celebrant_name, event_date, event_time, venue_name, venue_address, rsvp_deadline")
    .eq("id", 1)
    .maybeSingle();

  const displayDetails = {
    title: settings?.celebrant_name?.trim() || eventPlaceholders.title,
    date: formatEventDate(settings?.event_date) || eventPlaceholders.date,
    time: formatEventTime(settings?.event_time) || eventPlaceholders.time,
    venue: settings?.venue_name?.trim() || eventPlaceholders.venue,
    address: settings?.venue_address?.trim() || eventPlaceholders.address,
    deadline: formatEventDate(settings?.rsvp_deadline) || eventPlaceholders.deadline
  };
  const countdownTarget = getEventStartsAtIso(settings?.event_date, settings?.event_time);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
  const rsvpClosed = Boolean(settings?.rsvp_deadline && settings.rsvp_deadline < today);
  const place = [settings?.venue_name, settings?.venue_address].map((part) => part?.trim()).filter(Boolean).join(", ");
  const mapUrl = place ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(settings?.venue_address?.trim() || place) : null;
  const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const calendarUrl = countdownTarget
    ? "https://calendar.google.com/calendar/render?" + new URLSearchParams({
        action: "TEMPLATE",
        text: (settings?.celebrant_name?.trim() || "Gem") + "'s Birthday",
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
    { label: "Date", value: displayDetails.date, icon: "✳" },
    { label: "Time", value: displayDetails.time, icon: "◷" },
    { label: "Venue", value: displayDetails.venue, icon: "⌖" },
    { label: "Address", value: displayDetails.address, icon: "↗" },
    { label: "Please reply by", value: displayDetails.deadline, icon: "♡" }
  ];
  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Gem's Birthday home">
          <GemLogo className="brand-gem" />
          <span>Gem's Birthday</span>
        </a>
      </header>

      <section className="hero" id="top" aria-labelledby="hero-title">
        <div className="hero-orbit hero-orbit-one" aria-hidden="true" />
        <div className="hero-orbit hero-orbit-two" aria-hidden="true" />
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> YOU'RE ON THE GUEST LIST <span className="eyebrow-line" /></p>
          <h1 id="hero-title">A little party.<br /><em>A lot of love.</em></h1>
          <p className="hero-subtitle">Come celebrate {displayDetails.title.startsWith("[") ? "a very special birthday" : displayDetails.title} with good people, good food, and a little bit of magic.</p>
          {(settings?.event_date || settings?.venue_name) && (
            <p className="hero-when">
              {[formatEventDate(settings?.event_date), formatEventTime(settings?.event_time), settings?.venue_name?.trim()].filter(Boolean).join(" · ")}
            </p>
          )}
          <a className="primary-link" href="#rsvp">Save your seat</a>
          <p className="hero-note">A day to remember, shared with you.</p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-halo" />
          <div className="art-card">
            <span className="art-spark spark-one">✦</span>
            <span className="art-spark spark-two">✳</span>
            <span className="art-small-label">LET'S CELEBRATE</span>
            <div className="cake">
              <div className="candles"><i /><i /><i /></div>
              <div className="flame flame-one" /><div className="flame flame-two" /><div className="flame flame-three" />
              <div className="cake-top" />
              <div className="cake-middle"><span /><span /><span /></div>
              <div className="cake-base"><span /><span /><span /></div>
              <div className="cake-plate" />
            </div>
            <span className="art-bottom-label">MAKE A WISH</span>
          </div>
          <div className="art-sticker">good<br />times<br /><span>♡</span></div>
        </div>
      </section>

      <section className="event-section" aria-labelledby="event-heading">
        <div className="section-heading">
          <p className="eyebrow">THE DETAILS</p>
          <h2 id="event-heading">Mark your calendar.</h2>
          <p>Here’s everything you need to know before the confetti flies.</p>
        </div>
        <div className="details-card">
          <div className="details-intro">
            <span className="details-stamp" aria-hidden="true">♡</span>
            <div>
              <p className="eyebrow">THE INVITATION</p>
              <h3>{displayDetails.title}</h3>
              <p>We’d love to celebrate this special day with you.</p>
            </div>
          </div>
          <div className="details-grid">
            {details.map((item) => (
              <div className="detail-item" key={item.label}>
                <span className="detail-icon" aria-hidden="true">{item.icon}</span>
                <div><span className="detail-label">{item.label}</span><strong>{item.value}</strong></div>
              </div>
            ))}
          </div>
          {(mapUrl || calendarUrl) && (
            <div className="event-links">
              {mapUrl && <a className="primary-link" href={mapUrl} target="_blank" rel="noreferrer">Open in Maps</a>}
              {calendarUrl && <a className="primary-link" href={calendarUrl} target="_blank" rel="noreferrer">Add to Google Calendar</a>}
            </div>
          )}
          {!isComplete && <p className="placeholder-note">Some details are still missing. The host can complete them from the admin dashboard.</p>}
        </div>
        <EventCountdown targetIso={countdownTarget} />
      </section>

      <section className="rsvp-section" id="rsvp" aria-labelledby="rsvp-heading">
        <div className="rsvp-intro">
          <p className="eyebrow">KINDLY REPLY</p>
          <h2 id="rsvp-heading">Will you<br /><em>be there?</em></h2>
          <p>Let us know if you can make it. Each guest can submit one response. Please contact the host if you need a correction.</p>
          {process.env.HOST_CONTACT_URL?.startsWith("https://") && (
            <a className="secondary-link" href={process.env.HOST_CONTACT_URL} target="_blank" rel="noreferrer">Message the host</a>
          )}
          <div className="rsvp-flower" aria-hidden="true">✿</div>
        </div>
        <div className="rsvp-panel">
          <RsvpForm closed={rsvpClosed} mapUrl={mapUrl} calendarUrl={calendarUrl} deadline={formatEventDate(settings?.rsvp_deadline)} />
        </div>
      </section>

      <footer className="footer">
        <div><GemLogo className="footer-gem" /><span>Made for moments worth celebrating.</span></div>
        <Link href="/admin/login">Host sign in</Link>
      </footer>
    </main>
  );
}
