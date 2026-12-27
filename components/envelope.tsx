"use client";

import { MouseEvent, useEffect, useRef, useState } from "react";

const confetti = Array.from({ length: 16 }, (_, index) => index);

export function Envelope() {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);

  const reset = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setOpen(false);
  };

  // Close the envelope again whenever the guest leaves or returns to the cover.
  useEffect(() => {
    window.addEventListener("hashchange", reset);
    return () => {
      window.removeEventListener("hashchange", reset);
      reset();
    };
  }, []);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    if (timer.current !== null) return;
    setOpen(true);
    timer.current = window.setTimeout(() => {
      window.location.hash = "details";
    }, 1300);
  }

  return (
    <a className={"envelope" + (open ? " open" : "")} href="#details" onClick={handleClick} aria-label="Open invitation">
      <span className="envelope-art" aria-hidden="true">
        <span className="envelope-back" />
        <span className="envelope-letter"><span>You’re invited</span></span>
        <span className="envelope-front" />
        <span className="envelope-flap" />
        <span className="envelope-seal">♡</span>
        {confetti.map((index) => <i key={index} />)}
      </span>
      <span className="envelope-hint" aria-hidden="true">Tap to open</span>
    </a>
  );
}
