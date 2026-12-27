"use client";

import { FormEvent, useRef } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function DeleteHostEmailForm({
  email,
  action
}: {
  email: string;
  action: (formData: FormData) => Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);

  function confirmRemove(event: FormEvent<HTMLFormElement>) {
    if (confirmed.current) {
      confirmed.current = false;
      return;
    }
    event.preventDefault();
    dialogRef.current?.showModal();
  }

  return (
    <form ref={formRef} action={action} onSubmit={confirmRemove} className="inline-form">
      <input type="hidden" name="email" value={email} />
      <button className="text-button danger-button" type="submit">Remove access</button>
      <ConfirmDialog
        ref={dialogRef}
        title="Remove host access?"
        message={email + " will no longer be able to open the host dashboard."}
        confirmLabel="Remove"
        onConfirm={() => {
          confirmed.current = true;
          formRef.current?.requestSubmit();
        }}
      />
    </form>
  );
}
