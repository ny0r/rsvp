"use client";

import { forwardRef, useId } from "react";

type Props = {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
};

// A native <dialog> keeps focus trapping and the Escape key, with the site's own styling.
export const ConfirmDialog = forwardRef<HTMLDialogElement, Props>(function ConfirmDialog(
  { title, message, confirmLabel, onConfirm },
  ref
) {
  const id = useId();
  return (
    <dialog ref={ref} className="confirm-dialog" aria-labelledby={id + "-title"} aria-describedby={id + "-message"}>
      <span className="confirm-dialog-mark" aria-hidden="true">!</span>
      <h3 id={id + "-title"}>{title}</h3>
      <p id={id + "-message"}>{message}</p>
      <div className="confirm-dialog-actions">
        <button type="button" className="secondary-link" autoFocus onClick={(event) => event.currentTarget.closest("dialog")?.close()}>Cancel</button>
        <button
          type="button"
          className="confirm-dialog-danger"
          onClick={(event) => {
            event.currentTarget.closest("dialog")?.close();
            onConfirm();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
});
