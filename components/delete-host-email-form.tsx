"use client";

import type { FormEvent } from "react";

export function DeleteHostEmailForm({
  email,
  action
}: {
  email: string;
  action: (formData: FormData) => Promise<void>;
}) {
  function confirmRemove(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(`Remove host access for ${email}?`)) {
      event.preventDefault();
    }
  }

  return (
    <form action={action} onSubmit={confirmRemove} className="inline-form">
      <input type="hidden" name="email" value={email} />
      <button className="text-button danger-button" type="submit">Remove access</button>
    </form>
  );
}
