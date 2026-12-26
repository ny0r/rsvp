"use client";

import { FormEvent, useEffect, useState } from "react";

type SavedRsvp = {
  guest_name: string;
  attending: boolean;
  email: string | null;
  note: string | null;
};

const STORAGE_KEY = "birthday-rsvp-edit-key";

export function RsvpForm() {
  const [name, setName] = useState("");
  const [attendance, setAttendance] = useState<"yes" | "no" | "">("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [editKey, setEditKey] = useState("");
  const [manualEditKey, setManualEditKey] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [honeypot, setHoneypot] = useState("");

  useEffect(() => {
    const savedKey = window.localStorage.getItem(STORAGE_KEY);
    if (!savedKey) return;

    const controller = new AbortController();
    fetch("/api/rsvp/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ editKey: savedKey }),
      signal: controller.signal
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("No saved RSVP found for this browser.");
        return (await response.json()) as SavedRsvp;
      })
      .then((saved) => {
        setEditKey(savedKey);
        setName(saved.guest_name);
        setAttendance(saved.attending ? "yes" : "no");
        setEmail(saved.email ?? "");
        setNote(saved.note ?? "");
        setLoaded(true);
        setMessage("Your previous response has been loaded. You can update it below.");
      })
      .catch(() => {
        window.localStorage.removeItem(STORAGE_KEY);
      });

    return () => controller.abort();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

    const keyToUse = editKey || manualEditKey.trim();
    if (keyToUse && !/^[A-Za-z0-9_-]{40,64}$/.test(keyToUse)) {
      setError("Please check your private edit key. It should be 40–64 characters.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          attending: attendance === "yes",
          email: email.trim() || null,
          note: note.trim() || null,
          editKey: keyToUse || null,
          website: honeypot
        })
      });
      const result = (await response.json()) as { error?: string; editKey?: string; updated?: boolean };
      if (!response.ok || !result.editKey) {
        throw new Error(result.error || "We couldn’t save your response. Please try again.");
      }

      window.localStorage.setItem(STORAGE_KEY, result.editKey);
      setEditKey(result.editKey);
      setLoaded(true);
      setMessage(result.updated ? "Your RSVP has been updated. Thank you!" : "Your RSVP has been saved. We’re looking forward to celebrating with you!");
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyEditKey() {
    try {
      await navigator.clipboard.writeText(editKey);
      setMessage("Your private edit key has been copied.");
    } catch {
      setMessage("Copy wasn’t available. Select and copy the key shown below.");
    }
  }

  function forgetOnThisDevice() {
    window.localStorage.removeItem(STORAGE_KEY);
    setName("");
    setAttendance("");
    setEmail("");
    setNote("");
    setEditKey("");
    setManualEditKey("");
    setLoaded(false);
    setMessage("The saved key was removed from this browser. Your existing RSVP remains saved.");
    setError("");
  }

  return (
    <form className="rsvp-form" onSubmit={handleSubmit} noValidate>
      <div className="form-heading">
        <span className="form-step">01 / YOUR RSVP</span>
        <h3>Count me in.</h3>
        <p>Just a few details and you’re all set.</p>
      </div>

      {loaded && <p className="saved-indicator"><span aria-hidden="true">✓</span> Saved RSVP found on this device</p>}

      <div className="field-group">
        <label htmlFor="guest-name">Your name <span className="required-mark">*</span></label>
        <input id="guest-name" name="name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="First and last name" />
      </div>

      <fieldset className="field-group attendance-fieldset">
        <legend>Will you be joining us? <span className="required-mark">*</span></legend>
        <div className="attendance-options">
          <label className={`attendance-option ${attendance === "yes" ? "selected" : ""}`}>
            <input type="radio" name="attendance" value="yes" checked={attendance === "yes"} onChange={() => setAttendance("yes")} />
            <span className="radio-dot" aria-hidden="true" />
            <span><strong>Joyfully accept</strong><small>Can’t wait!</small></span>
          </label>
          <label className={`attendance-option ${attendance === "no" ? "selected" : ""}`}>
            <input type="radio" name="attendance" value="no" checked={attendance === "no"} onChange={() => setAttendance("no")} />
            <span className="radio-dot" aria-hidden="true" />
            <span><strong>Regretfully decline</strong><small>Will miss you!</small></span>
          </label>
        </div>
      </fieldset>

      {!editKey && !loaded && (
        <div className="field-group">
          <label htmlFor="existing-edit-key">Have an edit key? <span className="optional-mark">OPTIONAL</span></label>
          <input id="existing-edit-key" name="editKey" autoComplete="off" spellCheck={false} value={manualEditKey} onChange={(event) => setManualEditKey(event.target.value)} placeholder="Paste your private key to update an RSVP" />
          <span className="field-hint">Use this to update a response from another device.</span>
        </div>
      )}

      <div className="field-group">
        <label htmlFor="guest-email">Email <span className="optional-mark">OPTIONAL</span></label>
        <input id="guest-email" name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        <span className="field-hint">Only the host can see this. It’s not required.</span>
      </div>

      <div className="field-group">
        <label htmlFor="guest-note">A note for the host <span className="optional-mark">OPTIONAL</span></label>
        <textarea id="guest-note" name="note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Anything you’d like us to know?" />
      </div>

      <div className="honeypot" aria-hidden="true">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} />
      </div>

      {error && <p className="form-message error-message" role="alert">{error}</p>}
      {message && <p className="form-message success-message" role="status" aria-live="polite">{message}</p>}

      <button className="submit-button" type="submit" disabled={loading}>
        {loading ? "Saving your RSVP…" : editKey ? "Update my RSVP" : "Send my RSVP"}
        <span aria-hidden="true">↗</span>
      </button>

      {editKey && (
        <div className="edit-key-card">
          <div><span className="edit-key-label">YOUR PRIVATE EDIT KEY</span><p>Keep this key to update your RSVP from another device. It is shown only to you.</p></div>
          <code>{editKey}</code>
          <button className="copy-button" type="button" onClick={copyEditKey}>Copy key</button>
          <button className="forget-button" type="button" onClick={forgetOnThisDevice}>Forget this device</button>
        </div>
      )}

      <p className="privacy-note">Your response is private. Guests cannot view the guest list or other people’s answers.</p>
    </form>
  );
}
