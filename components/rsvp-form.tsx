"use client";

import { Icon } from "@/components/icon";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { TurnstileChallenge } from "@/components/turnstile-challenge";

export type GuestInvitationSummary = {
  guest_name: string;
  max_party_size: number;
  is_redeemed: boolean;
  is_revoked: boolean;
  attending: boolean | null;
  party_size: number | null;
};

type Props = {
  invitationToken: string | null;
  invitation: GuestInvitationSummary | null;
  invitationLookupFailed: boolean;
  closed?: boolean;
  deadline?: string | null;
  mapUrl?: string | null;
  calendarUrl?: string | null;
  contactUrl?: string | null;
  eventDate?: string | null;
  eventTime?: string | null;
  venue?: string | null;
};

export function RsvpForm({
  invitationToken,
  invitation,
  invitationLookupFailed,
  closed = false,
  deadline = null,
  mapUrl = null,
  calendarUrl = null,
  contactUrl = null,
  eventDate = null,
  eventTime = null,
  venue = null
}: Props) {
  const router = useRouter();
  const [attendance, setAttendance] = useState<"yes" | "no" | "">("");
  const [partySize, setPartySize] = useState(1);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [part, setPart] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedAttendance, setSubmittedAttendance] = useState<boolean | null>(null);
  const [submittedPartySize, setSubmittedPartySize] = useState<number | null>(null);
  const [isClosed, setIsClosed] = useState(closed);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [verificationError, setVerificationError] = useState("");
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  function goNext() {
    setError("");
    if (!attendance) {
      setError("Please let us know whether you can attend.");
      return;
    }
    setPart(2);
  }

  function goBack() {
    setError("");
    setVerificationError("");
    setTurnstileToken(null);
    setPart(1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !invitationToken || !invitation || invitation.is_redeemed || invitation.is_revoked || isClosed) return;

    if (part === 1) {
      goNext();
      return;
    }

    setError("");
    if (!attendance) {
      setError("Please let us know whether you can attend.");
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!note.trim() || note.trim().length > 500) {
      setError("Please write a birthday message for the celebrant (up to 500 characters).");
      return;
    }
    if (!turnstileSiteKey || !turnstileToken) {
      setError("Please complete the security check before sending your RSVP.");
      return;
    }
    if (attendance === "yes" && (!Number.isInteger(partySize) || partySize < 1 || partySize > invitation.max_party_size)) {
      setError("Please choose a valid number of guests.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          invitationToken,
          attending: attendance === "yes",
          email: cleanEmail,
          note: note.trim(),
          partySize: attendance === "yes" ? partySize : 0,
          turnstileToken
        })
      });
      const result = await response.json() as {
        error?: string;
        guestName?: string;
        attending?: boolean;
        partySize?: number;
        code?: string;
        ok?: boolean;
      };

      if (!response.ok || !result.ok) {
        if (response.status === 409) {
          router.refresh();
          setError("This invitation has already been used. Refreshing its latest status…");
          return;
        }
        if (result.code === "RSVP_CLOSED") {
          setIsClosed(true);
          return;
        }
        if (result.code === "TURNSTILE_FAILED") {
          setTurnstileToken(null);
          setTurnstileResetKey((value) => value + 1);
          setVerificationError("Verification failed. Please try again.");
          return;
        }
        throw new Error(result.error || "We couldn’t save your response. Please try again.");
      }

      setVerificationError("");
      setSubmitted(true);
      setSubmittedAttendance(result.attending ?? (attendance === "yes"));
      setSubmittedPartySize(result.partySize ?? (attendance === "yes" ? partySize : 0));
    } catch (submissionError) {
      setTurnstileToken(null);
      setTurnstileResetKey((value) => value + 1);
      setError(submissionError instanceof Error ? submissionError.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const contactButton = contactUrl && (
    <a className="secondary-link" href={contactUrl} target="_blank" rel="noreferrer">Message the host</a>
  );

  const retryVerification = () => {
    setVerificationError("");
    setTurnstileToken(null);
    setTurnstileResetKey((value) => value + 1);
  };

  const completion = (attending: boolean | null, guests: number | null) => (
    <div className="rsvp-complete" role="status" aria-live="polite">
      <span className="rsvp-complete-mark" aria-hidden="true">✓</span>
      <p className="form-step">RSVP RECEIVED</p>
      <h3>{attending === true ? "Yay, see you there!" : "We'll miss you! Thanks for letting us know."}</h3>
      {attending === true && (
        <>
          <p>Your RSVP is confirmed for {guests ?? 1} {guests === 1 ? "guest" : "guests"}.</p>
          {(eventDate || eventTime) && <p>{[eventDate, eventTime].filter(Boolean).join(" · ")}</p>}
          {venue && <p>{venue}</p>}
          <div className="rsvp-links">
            {calendarUrl && <a className="secondary-link" href={calendarUrl} target="_blank" rel="noreferrer">Add to Google Calendar</a>}
            {mapUrl && <a className="secondary-link" href={mapUrl} target="_blank" rel="noreferrer">Open in Maps</a>}
          </div>
        </>
      )}
      {contactButton}
    </div>
  );

  return (
    <form className="rsvp-form" onSubmit={handleSubmit} noValidate>
      {!invitationToken ? (
        <div className="rsvp-complete" role="status">
          <p className="form-step">PERSONAL INVITATION</p>
          <h3>Your invitation is waiting.</h3>
          <p>Please open the personal invitation link shared by the host to submit your RSVP. Each guest has a unique link.</p>
          {contactButton}
        </div>
      ) : invitationLookupFailed ? (
        <div className="rsvp-complete" role="alert">
          <span className="rsvp-complete-mark" aria-hidden="true">!</span>
          <p className="form-step">INVITATION STATUS</p>
          <h3>We couldn’t verify this invitation.</h3>
          <p>Please check your connection and try again. Your invitation remains unused until the database confirms a submission.</p>
          <button className="secondary-link" type="button" onClick={() => router.refresh()}>Try again</button>
          {contactButton}
        </div>
      ) : !invitation || invitation.is_revoked ? (
        <div className="rsvp-complete" role="alert">
          <span className="rsvp-complete-mark" aria-hidden="true">!</span>
          <p className="form-step">INVITATION STATUS</p>
          <h3>This invitation link is not valid.</h3>
          <p>Please contact the host and ask for a new personal invitation link.</p>
          {contactButton}
        </div>
      ) : invitation.is_redeemed ? (
        completion(invitation.attending, invitation.party_size)
      ) : submitted ? (
        completion(submittedAttendance, submittedPartySize)
      ) : isClosed ? (
        <div className="rsvp-complete" role="status">
          <p className="form-step">RSVP CLOSED</p>
          <h3>Thank you for your invitation.</h3>
          <p>RSVPs are now closed. Please contact the host if you need assistance.</p>
          {contactButton}
        </div>
      ) : (
        <>
          <div className="form-heading">
            <span className="form-step">STEP {part} OF 2</span>
            <h3>You're invited, {invitation.guest_name}.</h3>
            <p>Just a few details and you’re all set.</p>
            {deadline && <p className="reply-by">Please reply by {deadline}.</p>}
          </div>

          <div className="form-part" hidden={part !== 1}>
          <div className="field-group">
            <label htmlFor="guest-name">Invited guest</label>
            <input id="guest-name" name="name" value={invitation.guest_name} readOnly aria-readonly="true" />
            <span className="field-hint">This invitation is addressed to this guest.</span>
          </div>

          <fieldset className="field-group attendance-fieldset">
            <legend>Will you be joining us? <span className="required-mark">*</span></legend>
            <div className="attendance-options">
              <label className={"attendance-option" + (attendance === "yes" ? " selected" : "")}>
                <input type="radio" name="attendance" value="yes" checked={attendance === "yes"} onChange={() => setAttendance("yes")} required />
                <span className="radio-dot" aria-hidden="true" />
                <span><strong>Joyfully accepting</strong><small>I'll be there!</small></span>
              </label>
              <label className={"attendance-option" + (attendance === "no" ? " selected" : "")}>
                <input type="radio" name="attendance" value="no" checked={attendance === "no"} onChange={() => setAttendance("no")} />
                <span className="radio-dot" aria-hidden="true" />
                <span><strong>Regretfully declining</strong><small>Sorry, I can't make it.</small></span>
              </label>
            </div>
          </fieldset>

          {attendance === "yes" && invitation.max_party_size === 1 && (
            <p className="guest-allowance-note">This invitation is for you (1 guest).</p>
          )}
          {attendance === "yes" && invitation.max_party_size > 1 && (
            <div className="field-group">
              <label htmlFor="party-size">How many are coming, including you?</label>
              <select className="guest-count-select" id="party-size" value={partySize} onChange={(event) => setPartySize(Number(event.target.value))}>
                {Array.from({ length: invitation.max_party_size }, (_, index) => index + 1).map((count) => (
                  <option key={count} value={count}>{count} {count === 1 ? "guest" : "guests"}</option>
                ))}
              </select>
              <span className="field-hint">This invitation is for up to {invitation.max_party_size} guests.</span>
            </div>
          )}

          {error && part === 1 && <p className="form-message error-message" role="alert">{error}</p>}
          <button className="submit-button" type="submit">Next<Icon name="right" /></button>
          </div>

          <div className="form-part" hidden={part !== 2}>
          <div className="field-group">
            <label htmlFor="guest-email">Email <span className="required-mark">*</span></label>
            <input id="guest-email" name="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
            <span className="field-hint">Only the host can see this.</span>
          </div>

          <div className="field-group">
            <label htmlFor="guest-note">A message for the celebrant <span className="required-mark">*</span></label>
            <textarea id="guest-note" name="note" rows={3} maxLength={500} required value={note} onChange={(event) => setNote(event.target.value)} placeholder="Share a birthday wish or a few kind words…" />
          </div>

          {part === 2 && (
          <TurnstileChallenge
            siteKey={turnstileSiteKey}
            resetKey={turnstileResetKey}
            onTokenChange={(token) => {
              setTurnstileToken(token);
              if (token) setVerificationError("");
            }}
            onVerificationError={setVerificationError}
          />
          )}
          {verificationError && (
            <div className="form-message error-message verification-feedback" role="alert">
              <span>{verificationError}</span>
              <button className="retry-verification" type="button" onClick={retryVerification}>Retry verification</button>
            </div>
          )}
          {error && part === 2 && <p className="form-message error-message" role="alert">{error}</p>}
          <button className="submit-button" type="submit" disabled={loading || !attendance || !turnstileSiteKey || !turnstileToken}>
            {loading ? "Sending your RSVP…" : "Send my RSVP"}
          </button>
          <p className="privacy-note">This personal invitation is single-use and can be redeemed from any device.</p>
          <button className="form-back" type="button" onClick={goBack}><Icon name="left" />Previous step</button>
          </div>
        </>
      )}
    </form>
  );
}
