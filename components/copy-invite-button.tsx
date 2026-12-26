"use client";

import { useState } from "react";

export function CopyInviteButton() {
  const [label, setLabel] = useState("Copy invite link");

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/`);
      setLabel("Link copied ✓");
    } catch {
      setLabel("Couldn’t copy");
    }
    window.setTimeout(() => setLabel("Copy invite link"), 2000);
  }

  return <button className="secondary-link" type="button" onClick={copy} aria-live="polite">{label}</button>;
}
