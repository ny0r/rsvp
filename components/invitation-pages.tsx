"use client";

import { ReactNode, useEffect, useRef, useState } from "react";

const steps = ["invite", "details", "gifts", "rsvp"] as const;
type Step = (typeof steps)[number];

const labels: Record<Step, string> = { invite: "Invitation", details: "Details", gifts: "Gifts and contact", rsvp: "RSVP" };

function stepFromHash(): Step {
  const hash = window.location.hash.slice(1);
  // Old links to the former "Good to know" page now open the details page.
  if (hash === "know") return "details";
  return steps.find((step) => step === hash) ?? "invite";
}

type Props = {
  invite: ReactNode;
  details: ReactNode;
  gifts: ReactNode;
  showGifts: boolean;
  rsvp: ReactNode;
};

// The steps live in the URL hash, so the phone's back button works
// and the ?invite= token stays in the address.
export function InvitationPages({ invite, details, gifts, showGifts, rsvp }: Props) {
  const [current, setCurrent] = useState<Step>("invite");
  // The RSVP form loads on first visit, then stays mounted so typed answers are kept.
  const [rsvpOpened, setRsvpOpened] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = () => {
      let step = stepFromHash();
      if (step === "gifts" && !showGifts) step = "rsvp";
      setCurrent(step);
      if (step === "rsvp") setRsvpOpened(true);
    };
    const change = () => {
      show();
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0 });
        containerRef.current?.focus({ preventScroll: true });
      });
    };
    show();
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [showGifts]);

  const content: Record<Step, ReactNode> = { invite, details, gifts, rsvp: rsvpOpened ? rsvp : null };

  return (
    <div className="steps" ref={containerRef} tabIndex={-1}>
      <nav className="step-dots" aria-label="Invitation pages">
        {steps.filter((step) => step !== "gifts" || showGifts).map((step) => (
          <a key={step} href={"#" + step} aria-label={labels[step]} aria-current={step === current ? "step" : undefined} />
        ))}
      </nav>
      {steps.map((step) => (
        <div key={step} className="step-page" hidden={step !== current}>
          {content[step]}
        </div>
      ))}
    </div>
  );
}
