"use client";

import { Icon } from "@/components/icon";
import { FormEvent, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useRouter } from "next/navigation";
import { createGuestInvitation, revokeGuestInvitation } from "@/app/admin/actions";

export type ManagedGuestInvitation = {
  id: string;
  guest_name: string;
  max_party_size: number;
  created_at: string;
  redeemed_at: string | null;
  revoked_at: string | null;
};

export function InvitationManager({ invitations }: { invitations: ManagedGuestInvitation[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState<{ guestName: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [revoking, setRevoking] = useState<{ id: string; name: string } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setGenerated(null);
    setCopied(false);

    try {
      const result = await createGuestInvitation(new FormData(form));
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setGenerated({ guestName: result.guestName, url: result.invitationUrl });
      form.reset();
      router.refresh();
    } catch {
      setError("The invitation could not be created. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.url);
      setCopied(true);
      setError("");
    } catch {
      setError("Copy was blocked by the browser. Select the invitation link and copy it manually.");
    }
  }

  async function handleRevoke(invitationId: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await revokeGuestInvitation(invitationId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setGenerated(null);
      router.refresh();
    } catch {
      setError("This invitation could not be revoked. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const formatCreatedAt = (value: string) => new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila"
  }).format(new Date(value));

  return (
    <section className="response-section invitation-manager" aria-labelledby="invitation-manager-heading">
      <div className="response-heading">
        <div>
          <h2 id="invitation-manager-heading">Guest invitations</h2>
          <p>Create a private one-time RSVP link for each invited guest.</p>
        </div>
      </div>

      <form className="invitation-create-form" onSubmit={handleCreate}>
        <div className="invitation-create-field">
          <label htmlFor="invitation-guest-name">Guest name</label>
          <input id="invitation-guest-name" name="guestName" minLength={2} maxLength={80} required placeholder="e.g. Alex Santos" />
        </div>
        <div className="invitation-create-field">
          <label htmlFor="invitation-max-party-size">Guest allowance</label>
          <select id="invitation-max-party-size" name="maxPartySize" defaultValue="1">
            {Array.from({ length: 10 }, (_, index) => index + 1).map((count) => (
              <option key={count} value={count}>{count} {count === 1 ? "guest" : "guests"}</option>
            ))}
          </select>
          <span className="field-hint">Includes the invited guest.</span>
        </div>
        <button className="filter-button invitation-create-button" type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create invitation"}
        </button>
      </form>

      {error && <p className="form-message error-message" role="alert">{error}</p>}

      {generated && (
        <div className="generated-invitation" aria-live="polite">
          <div>
            <strong>Invitation link ready for {generated.guestName}</strong>
            <p>Copy and send this link privately. It is shown only once because the database stores only its hash.</p>
          </div>
          <div className="generated-invitation-link">
            <input aria-label="New guest invitation link" readOnly value={generated.url} onFocus={(event) => event.currentTarget.select()} />
            <button className="secondary-link" type="button" onClick={handleCopy}>{copied ? "Copied" : "Copy link"}</button>
          </div>
        </div>
      )}

      <div className="invitation-list-heading">
        <strong>Issued invitations</strong>
        <span>{invitations.length} total</span>
      </div>

      {invitations.length === 0 ? (
        <div className="empty-state invitation-empty">
          <span aria-hidden="true"><Icon name="heart" /></span>
          <h3>No invitations created yet</h3>
          <p>Create a private link above for each guest you plan to invite.</p>
        </div>
      ) : (
        <div className="invitation-list">
          {invitations.map((invitation) => {
            const status = invitation.redeemed_at ? "Used" : invitation.revoked_at ? "Revoked" : "Unused";
            return (
              <article className="invitation-item" key={invitation.id}>
                <div className="invitation-item-main">
                  <strong>{invitation.guest_name}</strong>
                  <span>Created {formatCreatedAt(invitation.created_at)}</span>
                  <span>{invitation.max_party_size} {invitation.max_party_size === 1 ? "guest" : "guests"} allowed</span>
                </div>
                <span className={"invitation-status invitation-status-" + status.toLowerCase()}>{status}</span>
                {!invitation.redeemed_at && !invitation.revoked_at && (
                  <button className="invitation-revoke-button" type="button" disabled={busy} onClick={() => { setRevoking({ id: invitation.id, name: invitation.guest_name }); dialogRef.current?.showModal(); }}>
                    Revoke
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <p className="invitation-manager-note">Each link can be redeemed once, including across different devices. Unused links can be revoked. If a link is lost, revoke it and create a replacement.</p>
      <ConfirmDialog
        ref={dialogRef}
        title="Revoke this invitation?"
        message={"The unused link for " + (revoking?.name ?? "this guest") + " will stop working."}
        confirmLabel="Revoke"
        onConfirm={() => { if (revoking) void handleRevoke(revoking.id); }}
      />
    </section>
  );
}
