"use client";

import type { FormEvent, ReactNode } from "react";

export function DeleteRsvpForm({ id, action, children }: { id: string; action: (formData: FormData) => Promise<void>; children: ReactNode }) {
  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm("Delete this RSVP permanently? This cannot be undone.")) event.preventDefault();
  }
  return <form action={action} onSubmit={confirmDelete} className="inline-form"><input type="hidden" name="id" value={id} /><button className="text-button danger-button" type="submit">{children}</button></form>;
}
