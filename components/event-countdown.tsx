"use client";

import { ReactNode, useEffect, useState } from "react";
import { CardGemGarden } from "@/components/gem-garden";

type Remaining = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  finished: boolean;
};

const units: { key: keyof Pick<Remaining, "days" | "hours" | "minutes" | "seconds">; label: string }[] = [
  { key: "days", label: "Days" },
  { key: "hours", label: "Hours" },
  { key: "minutes", label: "Minutes" },
  { key: "seconds", label: "Seconds" }
];

export function EventCountdown({ targetIso, children }: { targetIso: string | null; children?: ReactNode }) {
  const [remaining, setRemaining] = useState<Remaining | null>(null);

  useEffect(() => {
    if (!targetIso) {
      setRemaining(null);
      return;
    }

    const target = Date.parse(targetIso);
    if (!Number.isFinite(target)) {
      setRemaining(null);
      return;
    }

    const update = () => {
      const difference = target - Date.now();
      if (difference <= 0) {
        setRemaining({ days: 0, hours: 0, minutes: 0, seconds: 0, finished: true });
        return;
      }

      const totalSeconds = Math.floor(difference / 1000);
      setRemaining({
        days: Math.floor(totalSeconds / 86_400),
        hours: Math.floor((totalSeconds % 86_400) / 3_600),
        minutes: Math.floor((totalSeconds % 3_600) / 60),
        seconds: totalSeconds % 60,
        finished: false
      });
    };

    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [targetIso]);

  return (
    <div className="countdown-card" aria-live="off">
      <CardGemGarden variant="countdown" />
      <p className="eyebrow">MARK YOUR CALENDAR</p>
      <h3>Let the countdown begin.</h3>
      {!targetIso ? (
        <p className="countdown-pending">The countdown will appear once the host adds the event date and time.</p>
      ) : !remaining ? (
        <p className="countdown-pending">Preparing your countdown…</p>
      ) : remaining.finished ? (
        <p className="countdown-started">It’s celebration time! Have a wonderful birthday.</p>
      ) : (
        <div className="countdown-units">
          {units.map(({ key, label }) => (
            <div className="countdown-unit" key={key}>
              <strong>{String(remaining[key]).padStart(2, "0")}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}
      <p className="countdown-timezone">Countdown follows Philippine time (PHT).</p>
      {children}
    </div>
  );
}
