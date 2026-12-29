"use client";

import { ReactNode, useEffect, useRef, useState } from "react";

const steps = ["invite", "details", "know", "rsvp"] as const;
type Step = (typeof steps)[number];

const labels: Record<Step, string> = { invite: "Invitation", details: "Details", know: "Good to know", rsvp: "RSVP" };

function stepFromHash(showKnow: boolean): Step {
  const hash = window.location.hash.slice(1);
  const requested = steps.find((step) => step === hash);
  if (requested === "know" && !showKnow) return "rsvp";
  return requested ?? "invite";
}

type Props = {
  invite: ReactNode;
  details: ReactNode;
  know: ReactNode;
  rsvp: ReactNode;
  showKnow?: boolean;
};

// The steps live in the URL hash, so the phone's back button works
// and the ?invite= token stays in the address.
export function InvitationPages({ invite, details, know, rsvp, showKnow = true }: Props) {
  const [current, setCurrent] = useState<Step>("invite");
  // The RSVP form loads on first visit, then stays mounted so typed answers are kept.
  const [rsvpOpened, setRsvpOpened] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const visibleSteps = showKnow ? steps : steps.filter((step) => step !== "know");

  useEffect(() => {
    const show = () => {
      const requestedHash = window.location.hash.slice(1);
      const step = stepFromHash(showKnow);
      if (!showKnow && requestedHash === "know") {
        window.history.replaceState(null, "", window.location.pathname + window.location.search + "#rsvp");
      }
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
  }, [showKnow]);

  const content: Record<Step, ReactNode> = { invite, details, know, rsvp: rsvpOpened ? rsvp : null };

  return (
    <div className="steps" ref={containerRef} tabIndex={-1}>
      <nav className="step-dots" aria-label="Invitation pages">
        {visibleSteps.map((step) => (
          <a key={step} href={"#" + step} aria-label={labels[step]} aria-current={step === current ? "step" : undefined} />
        ))}
      </nav>
      {visibleSteps.map((step) => (
        <div key={step} className="step-page" hidden={step !== current}>
          {content[step]}
        </div>
      ))}
    </div>
  );
}
