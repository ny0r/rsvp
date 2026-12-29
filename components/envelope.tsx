"use client";

import { Icon } from "@/components/icon";
import { CSSProperties, MouseEvent, ReactNode, useEffect, useRef, useState } from "react";

const confetti = Array.from({ length: 16 }, (_, index) => index);

// The cover card with an envelope behind it. Tapping it lifts the card, then shows the details.
export function Envelope({ children, note }: { children: ReactNode; note?: ReactNode }) {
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
    <div className={"invite-open" + (open ? " open" : "")}>
      <span className="invite-envelope" aria-hidden="true" />
      <div className="invite-card">
        {children}
        <a className="invite-hint" href="#details" onClick={handleClick}>Tap to see relevant details<Icon name="right" /></a>
        {note}
      </div>
      <a className="invite-link" href="#details" onClick={handleClick} aria-label="Open invitation" />
      <span className="invite-confetti" aria-hidden="true">
        {confetti.map((index) => {
          const angle = (2 * Math.PI * index) / confetti.length;
          const reach = index % 2 ? 190 : 130;
          return <i key={index} style={{ "--x": Math.round(Math.cos(angle) * reach) + "px", "--y": Math.round(Math.sin(angle) * reach) + "px" } as CSSProperties} />;
        })}
      </span>
    </div>
  );
}
