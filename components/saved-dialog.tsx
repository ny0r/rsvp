"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Pops up after a save so the host can't miss that it worked.
export function SavedDialog({ title, message }: { title: string; message: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  return (
    // Clearing the address on close lets the popup show again after the next save.
    <dialog ref={ref} className="confirm-dialog saved-dialog" aria-labelledby="saved-title" onClose={() => router.replace("/admin", { scroll: false })}>
      <span className="confirm-dialog-mark" aria-hidden="true">✓</span>
      <h3 id="saved-title">{title}</h3>
      <p>{message}</p>
      <button type="button" className="secondary-link" autoFocus onClick={() => ref.current?.close()}>OK</button>
    </dialog>
  );
}
