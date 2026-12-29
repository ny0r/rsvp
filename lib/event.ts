export type EventSettings = {
  celebrant_name: string | null;
  event_date: string | null;
  event_time: string | null;
  venue_name: string | null;
  venue_address: string | null;
  rsvp_deadline: string | null;
};

export const eventPlaceholders = {
  title: "[Add the birthday celebrant's name]",
  date: "[Add the event date]",
  time: "[Add the event time]",
  venue: "[Add the venue name]",
  address: "[Add the full venue address]",
  deadline: "[Add the RSVP deadline]"
};

export function formatEventDate(value: string | null | undefined) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "long",
    timeZone: "UTC"
  }).format(date);
}

export function formatEventWeekday(value: string | null | undefined) {
  if (!formatEventDate(value)) return null;
  return new Intl.DateTimeFormat("en-PH", { weekday: "long", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));
}

// "4:30 in the afternoon", for the invitation card.
export function formatEventTimeInWords(value: string | null | undefined) {
  const time = formatEventTime(value);
  if (!time) return null;
  const hours = Number(value!.slice(0, 2));
  const part = hours < 12 ? "in the morning" : hours === 12 ? "noon" : hours < 18 ? "in the afternoon" : "in the evening";
  return time.replace(/\s*[ap]\.?\s?m\.?$/i, "") + " " + part;
}

export function formatEventTime(value: string | null | undefined) {
  if (!value) return null;
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h12",
    timeZone: "UTC"
  }).format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
}

// Birthday events use Philippine local time (UTC+8), which has no daylight
// saving transition. Build an explicit offset so every visitor sees one target.
export function getEventStartsAtIso(
  date: string | null | undefined,
  time: string | null | undefined
) {
  if (!date || !time) return null;
  const match = /^(\d{2}):(\d{2})/.exec(time);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  const iso = date + "T" + match[1] + ":" + match[2] + ":00+08:00";
  const timestamp = Date.parse(iso);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

// Guests can still reply on the deadline day itself (Philippine time).
export function daysLeftToReply(deadline: string | null | undefined, now = new Date()) {
  if (!deadline) return "Not set";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(now);
  const days = Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000);
  if (days < 0) return "Closed";
  return days === 0 ? "Last day" : days;
}


// Guests may reply through the full deadline day, but never after the event begins.
// All calendar/date comparisons use Philippine local time.
export function isRsvpClosed(
  deadline: string | null | undefined,
  eventStartsAtIso: string | null | undefined,
  now = new Date()
) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila"
  }).format(now);
  const deadlinePassed = Boolean(deadline && deadline < today);
  const eventStart = eventStartsAtIso ? Date.parse(eventStartsAtIso) : Number.NaN;
  const eventStarted = Number.isFinite(eventStart) && eventStart <= now.getTime();
  return deadlinePassed || eventStarted;
}

// The closing page appears at midnight (Philippine time) after the party day.
export function getClosingTimeIso(date: string | null | undefined) {
  const startOfDay = getEventStartsAtIso(date, "00:00");
  return startOfDay ? new Date(Date.parse(startOfDay) + 86_400_000).toISOString() : null;
}

export function hasEventEnded(closingTimeIso: string | null | undefined, now = new Date()) {
  const closingTime = closingTimeIso ? Date.parse(closingTimeIso) : Number.NaN;
  return Number.isFinite(closingTime) && closingTime <= now.getTime();
}
