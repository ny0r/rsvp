"use client";

import { useState } from "react";

// Opens the device's share menu (Messenger, SMS and so on), or copies the link where there isn't one.
export function ShareInviteButton({ name }: { name: string }) {
  const [label, setLabel] = useState("Share invitation");

  async function share() {
    const url = `${window.location.origin}/`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${name}'s Birthday`, text: `You're invited to ${name}'s Birthday!`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setLabel("Link copied ✓");
    } catch (error) {
      // Closing the share menu without choosing is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setLabel("Couldn’t share");
    }
    window.setTimeout(() => setLabel("Share invitation"), 2000);
  }

  return <button className="secondary-link" type="button" onClick={share} aria-live="polite">{label}</button>;
}
