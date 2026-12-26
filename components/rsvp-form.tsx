"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type SavedRsvp = {
  guest_name: string;
  attending: boolean;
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
    // The HttpOnly cookie is still available to the server-side lookup.
    return null;
  }
}

function saveSubmissionKey(key: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // Keep the key in component state for retries; the server also sets an HttpOnly cookie.
  }
}

function clearSavedSubmissionKey() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // No local key to clear; the API also clears an invalid submission cookie.
  }
}

export function RsvpForm({ closed = false, deadline = null, mapUrl = null, calendarUrl = null, contactUrl = null }: { closed?: boolean; deadline?: string | null; mapUrl?: string | null; calendarUrl?: string | null; contactUrl?: string | null }) {
  const [partySize, setPartySize] = useState(1);
  const [name, setName] = useState("");
  const [attendance, setAttendance] = useState<"yes" | "no" | "">("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"checking" | "new" | "submitted" | "unavailable">("checking");
  const [honeypot, setHoneypot] = useState("");
  const [isClosed, setIsClosed] = useState(closed);
  const [pendingSubmissionKey, setPendingSubmissionKey] = useState<string | null>(null);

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

      const saved = (await response.json()) as SavedRsvp;
      if (signal?.aborted) return;
      setName(saved.guest_name);
      setAttendance(saved.attending ? "yes" : "no");
      setStatus("submitted");
    } catch (verificationError) {
      if (signal?.aborted) return;
      setError(verificationError instanceof Error ? verificationError.message : "We couldn’t verify this browser’s RSVP.");
      setStatus("unavailable");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void verifySavedRsvp(controller.signal);
    return () => controller.abort();
  }, [verifySavedRsvp]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "new" || loading) return;
    setError("");
    setMessage("");

    if (name.trim().length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    if (!attendance) {
      setError("Please let us know whether you can attend.");
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!note.trim()) {
      setError("Please write a birthday message for the celebrant.");
      return;
    }

    setLoading(true);
    try {
      const submissionKey = pendingSubmissionKey || getSavedSubmissionKey() || createSubmissionKey();
      setPendingSubmissionKey(submissionKey);
      saveSubmissionKey(submissionKey);

      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          attending: attendance === "yes",
          email: cleanEmail,
          note: note.trim(),
          submissionKey,
          partySize,
          website: honeypot
        })
      });

      const result = (await response.json()) as { error?: string; editKey?: string };
      if (!response.ok || !result.editKey) {
        if (response.status === 403) {
          setIsClosed(true);
          setError("");
          return;
        }
        if (response.status === 409) {
          const lookup = await fetch("/api/rsvp/lookup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ editKey: submissionKey }),
            cache: "no-store"
          });
          if (lookup.ok) {
            const saved = (await lookup.json()) as SavedRsvp;
            setName(saved.guest_name);
            setAttendance(saved.attending ? "yes" : "no");
            setStatus("submitted");
            return;
          }
        }
        throw new Error(result.error || "We couldn’t save your response. Please try again.");
      }

      setPendingSubmissionKey(result.editKey);
      saveSubmissionKey(result.editKey);
      setStatus("submitted");
      setMessage("Your RSVP has been received. Thank you!");
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const contactButton = contactUrl && <a className="secondary-link" href={contactUrl} target="_blank" rel="noreferrer">Message the host</a>;

  return (
    <form className="rsvp-form" onSubmit={handleSubmit} noValidate>
      <div className="form-heading">
        <span className="form-step">01 / YOUR RSVP</span>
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
          <h3>{"Thank you" + (name ? ", " + name : "") + "!"}</h3>
          <p>{attendance === "yes" ? "We’re looking forward to celebrating with you." : attendance === "no" ? "Thank you for letting us know. You’ll be missed." : "Your response has been saved."}</p>
          {attendance === "yes" && (mapUrl || calendarUrl) && (
            <div className="rsvp-links">
              {calendarUrl && <a className="secondary-link" href={calendarUrl} target="_blank" rel="noreferrer">Google Calendar</a>}
              {calendarUrl && <a className="secondary-link" href="/calendar">Apple / Outlook calendar</a>}
              {mapUrl && <a className="secondary-link" href={mapUrl} target="_blank" rel="noreferrer">Open in Maps</a>}
            </div>
          )}
          <p className="rsvp-complete-note">Your RSVP has been recorded. Each guest can submit once. Please contact the host if you need a correction.</p>
          {contactButton}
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
              <select id="party-size" value={partySize} onChange={(event) => setPartySize(Number(event.target.value))}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
            </div>
          )}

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

          {error && <p className="form-message error-message" role="alert">{error}</p>}
          {message && <p className="form-message success-message" role="status" aria-live="polite">{message}</p>}

          <button className="submit-button" type="submit" disabled={loading}>
            {loading ? "Sending your RSVP…" : "Send my RSVP"}
          </button>

          <p className="privacy-note">You can submit one RSVP from this browser. Please contact the host if you need to correct a submitted response.</p>
        </>
      )}
    </form>
  );
}
