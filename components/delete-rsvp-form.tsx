"use client";

import { FormEvent, ReactNode, useRef } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function DeleteRsvpForm({ id, action, children }: { id: string; action: (formData: FormData) => Promise<void>; children: ReactNode }) {
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);

  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (confirmed.current) {
      confirmed.current = false;
      return;
    }
    event.preventDefault();
    dialogRef.current?.showModal();
  }

  return (
    <form ref={formRef} action={action} onSubmit={confirmDelete} className="inline-form">
      <input type="hidden" name="id" value={id} />
      <button className="text-button danger-button" type="submit">{children}</button>
      <ConfirmDialog
        ref={dialogRef}
        title="Delete this RSVP?"
        message="It will be removed permanently. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => {
          confirmed.current = true;
          formRef.current?.requestSubmit();
        }}
      />
    </form>
  );
}
