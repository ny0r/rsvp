"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Switches an open page to the closing message when the countdown reaches zero.
// The time left comes from the server, so a phone with a wrong clock still switches on time.
export function EventEndWatcher({ msLeft }: { msLeft: number }) {
  const router = useRouter();

  useEffect(() => {
    const openedAt = Date.now();
    let fade: number | undefined;
    const check = window.setInterval(() => {
      if (Date.now() - openedAt < msLeft + 1000) return;
      window.clearInterval(check);
      document.body.classList.add("page-leaving");
      fade = window.setTimeout(() => router.refresh(), 900);
    }, 1000);
    return () => {
      window.clearInterval(check);
      window.clearTimeout(fade);
      document.body.classList.remove("page-leaving");
    };
  }, [msLeft, router]);

  return null;
}
