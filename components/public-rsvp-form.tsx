"use client";

import { Icon } from "@/components/icon";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { TurnstileChallenge } from "@/components/turnstile-challenge";

type SavedRsvp = {
  guest_name: string;
  attending: boolean;
  party_size: number;
};

type Props = {
  closed?: boolean;
  deadline?: string | null;
  mapUrl?: string | null;
  calendarUrl?: string | null;
  contactUrl?: string | null;
  eventDate?: string | null;
  eventTime?: string | null;
  venue?: string | null;
};

const STORAGE_KEY = "birthday-rsvp-edit-key";

function createSubmissionKey() {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function getSavedSubmissionKey() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveSubmissionKey(key: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // The server also sets an HttpOnly cookie after a successful submission.
  }
}

function clearSavedSubmissionKey() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // The browser storage may be unavailable; the server clears its cookie too.
  }
}

export function PublicRsvpForm({
  closed = false,
  deadline = null,
  mapUrl = null,
  calendarUrl = null,
  contactUrl = null,
  eventDate = null,
  eventTime = null,
  venue = null
}: Props) {
  const [partySize, setPartySize] = useState(1);
  const [name, setName] = useState("");
  const [attendance, setAttendance] = useState<"yes" | "no" | "">("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [part, setPart] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"checking" | "new" | "submitted" | "unavailable">("checking");
  const [honeypot, setHoneypot] = useState("");
  const [isClosed, setIsClosed] = useState(closed);
  const [pendingSubmissionKey, setPendingSubmissionKey] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [verificationError, setVerificationError] = useState("");
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  const verifySavedRsvp = useCallback(async (signal?: AbortSignal) => {
    setStatus("checking");
    setError("");
    const savedKey = getSavedSubmissionKey();

    try {
      const response = await fetch("/api/rsvp/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(savedKey ? { editKey: savedKey } : {}),
        cache: "no-store",
        signal
      });

      if (signal?.aborted) return;
      if (response.status === 404) {
        clearSavedSubmissionKey();
        setPendingSubmissionKey(null);
        setStatus("new");
        return;
      }
      if (!response.ok) throw new Error("We couldn’t verify this browser’s RSVP.");

      const saved = await response.json() as SavedRsvp;
      if (signal?.aborted) return;
      setName(saved.guest_name);
      setAttendance(saved.attending ? "yes" : "no");
      setPartySize(Number(saved.party_size ?? (saved.attending ? 1 : 0)));
      setStatus("submitted");
    } catch (verificationError) {
      if (signal?.aborted) return;
      setError(verificationError instanceof Error
        ? verificationError.message
        : "We couldn’t verify this browser’s RSVP.");
      setStatus("unavailable");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void verifySavedRsvp(controller.signal);
    return () => controller.abort();
  }, [verifySavedRsvp]);

  function goNext() {
    setError("");
    if (name.trim().length < 2 || name.trim().length > 80) {
      setError("Please enter your name (2 to 80 characters).");
      return;
    }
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
    if (status !== "new" || loading || isClosed) return;

    if (part === 1) {
      goNext();
      return;
    }

    setError("");
    if (name.trim().length < 2 || name.trim().length > 80) {
      setError("Please enter your name (2 to 80 characters).");
      return;
    }
    if (!attendance) {
      setError("Please let us know whether you can attend.");
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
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
    if (attendance === "yes" && (!Number.isInteger(partySize) || partySize < 1 || partySize > 5)) {
      setError("Please choose a valid number of guests.");
      return;
    }

    setLoading(true);
    try {
      const submissionKey = pendingSubmissionKey || getSavedSubmissionKey() || createSubmissionKey();
      setPendingSubmissionKey(submissionKey);
      saveSubmissionKey(submissionKey);

      const response = await fetch("/api/rsvp/public", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          name: name.trim(),
          attending: attendance === "yes",
          email: cleanEmail,
          note: note.trim(),
          submissionKey,
          partySize: attendance === "yes" ? partySize : 0,
          website: honeypot,
          turnstileToken
        })
      });

      const result = await response.json() as { error?: string; code?: string; editKey?: string; ok?: boolean; partySize?: number };
      if (!response.ok || !result.ok || !result.editKey) {
        if (response.status === 409) {
          await verifySavedRsvp();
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
      setPartySize(Number(result.partySize ?? (attendance === "yes" ? partySize : 0)));
      setPendingSubmissionKey(result.editKey);
      saveSubmissionKey(result.editKey);
      setStatus("submitted");
    } catch (submissionError) {
      setTurnstileToken(null);
      setTurnstileResetKey((value) => value + 1);
      setError(submissionError instanceof Error
        ? submissionError.message
        : "Something went wrong. Please try again.");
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

  return (
    <form className="rsvp-form" onSubmit={handleSubmit} noValidate>
      <div className="form-heading">
        <span className="form-step">{status === "new" && !isClosed ? "STEP " + part + " OF 2" : "YOUR RSVP"}</span>
        <h3>Count me in.</h3>
        <p>Just a few details and you’re all set.</p>
        {deadline && !isClosed && status === "new" && <p className="reply-by">Please reply by {deadline}.</p>}
      </div>

      {status === "checking" && (
        <p className="saved-indicator" role="status">Checking whether an RSVP has already been submitted…</p>
      )}

      {status === "unavailable" && (
        <div className="rsvp-complete" role="alert">
          <span className="rsvp-complete-mark" aria-hidden="true">!</span>
          <p className="form-step">RSVP STATUS</p>
          <h3>We can’t verify your response right now.</h3>
          <p>{error || "Please try verifying again. New submissions stay paused until we can confirm this browser’s RSVP status."}</p>
          <button className="secondary-link" type="button" onClick={() => void verifySavedRsvp()}>Try again</button>
        </div>
      )}

      {status === "submitted" && (
        <div className="rsvp-complete" role="status" aria-live="polite">
          <span className="rsvp-complete-mark" aria-hidden="true">✓</span>
          <p className="form-step">RSVP RECEIVED</p>
          <h3>{attendance === "yes" ? "Yay, see you there!" : "We'll miss you! Thanks for letting us know."}</h3>
          {attendance === "yes" && (
            <>
              <p>Your RSVP is confirmed for {partySize} {partySize === 1 ? "guest" : "guests"}.</p>
              {(eventDate || eventTime) && <p>{[eventDate, eventTime].filter(Boolean).join(" · ")}</p>}
              {venue && <p>{venue}</p>}
              <div className="rsvp-links">
                {calendarUrl && <a className="secondary-link" href={calendarUrl} target="_blank" rel="noreferrer">Add to Google Calendar</a>}
                {mapUrl && <a className="secondary-link" href={mapUrl} target="_blank" rel="noreferrer">Open in Maps</a>}
              </div>
            </>
          )}
        </div>
      )}

      {status === "new" && isClosed && (
        <>
          <p className="saved-indicator" role="status">RSVPs are now closed. Please contact the host.</p>
          {contactButton}
        </>
      )}

      {status === "new" && !isClosed && (
        <>
          <div className="form-part" hidden={part !== 1}>
          <div className="field-group">
            <label htmlFor="guest-name">Your name <span className="required-mark">*</span></label>
            <input id="guest-name" name="name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="First and last name" />
          </div>

          <fieldset className="field-group attendance-fieldset">
            <legend>Will you be joining us? <span className="required-mark">*</span></legend>
            <div className="attendance-options">
              <label className={"attendance-option" + (attendance === "yes" ? " selected" : "")}>
                <input type="radio" name="attendance" value="yes" checked={attendance === "yes"} onChange={() => setAttendance("yes")} />
                <span className="radio-dot" aria-hidden="true" />
                <span><strong>Joyfully accept</strong><small>Can’t wait!</small></span>
              </label>
              <label className={"attendance-option" + (attendance === "no" ? " selected" : "")}>
                <input type="radio" name="attendance" value="no" checked={attendance === "no"} onChange={() => setAttendance("no")} />
                <span className="radio-dot" aria-hidden="true" />
                <span><strong>Regretfully decline</strong><small>Will miss you!</small></span>
              </label>
            </div>
          </fieldset>

          {attendance === "yes" && (
            <div className="field-group">
              <label htmlFor="party-size">How many are coming, including you?</label>
              <select className="guest-count-select" id="party-size" value={partySize} onChange={(event) => setPartySize(Number(event.target.value))}>
                {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count} {count === 1 ? "guest" : "guests"}</option>)}
              </select>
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

          <div className="honeypot" aria-hidden="true">
            <label htmlFor="website">Leave this field empty</label>
            <input id="website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} />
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

          <button className="submit-button" type="submit" disabled={loading || !turnstileSiteKey || !turnstileToken}>
            {loading ? "Sending your RSVP…" : "Send my RSVP"}
          </button>

          <p className="privacy-note">You can submit one RSVP from this browser. Please contact the host if you need to correct a submitted response.</p>
          <button className="form-back" type="button" onClick={goBack}><Icon name="left" />Previous step</button>
          </div>
        </>
      )}
    </form>
  );
}
