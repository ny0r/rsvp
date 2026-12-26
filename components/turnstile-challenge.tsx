"use client";

import { useEffect, useRef } from "react";

type WidgetSize = "compact" | "flexible";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: {
        sitekey: string;
        action: string;
        callback: (token: string) => void;
        "expired-callback": () => void;
        "error-callback": () => void;
        theme?: "light" | "dark" | "auto";
        size?: "normal" | "compact" | "flexible";
      }) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

type Props = {
  siteKey: string;
  resetKey: number;
  onTokenChange: (token: string | null) => void;
  onVerificationError?: (message: string) => void;
};

export function TurnstileChallenge({ siteKey, resetKey, onTokenChange, onVerificationError }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const callbackRef = useRef(onTokenChange);
  const errorCallbackRef = useRef(onVerificationError);
  useEffect(() => { callbackRef.current = onTokenChange; }, [onTokenChange]);
  useEffect(() => { errorCallbackRef.current = onVerificationError; }, [onVerificationError]);

  useEffect(() => {
    const container = containerRef.current;
    if (!siteKey || !container) return;
    let disposed = false;
    let renderedSize: WidgetSize | null = null;
    let addedScript: HTMLScriptElement | null = null;
    let activeScript: HTMLScriptElement | null = null;

    const reportError = (message: string) => {
      callbackRef.current(null);
      errorCallbackRef.current?.(message);
    };
    const renderWidget = () => {
      if (disposed || !window.turnstile || !containerRef.current) return;
      const width = containerRef.current.getBoundingClientRect().width;
      if (width <= 0) return;
      const nextSize: WidgetSize = width < 300 ? "compact" : "flexible";
      if (widgetIdRef.current && renderedSize === nextSize) return;
      if (widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
        callbackRef.current(null);
      }
      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action: "rsvp_submit",
          theme: "light",
          size: nextSize,
          callback: (token) => {
            errorCallbackRef.current?.("");
            callbackRef.current(token);
          },
          "expired-callback": () => reportError("Verification expired. Please try again."),
          "error-callback": () => reportError("Verification couldn't be completed. Please try again.")
        });
        renderedSize = nextSize;
      } catch {
        reportError("Verification couldn't be loaded. Please try again.");
      }
    };
    const onScriptError = () => {
      activeScript?.remove();
      reportError("Verification couldn't be loaded. Please try again.");
    };
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(renderWidget) : null;
    observer?.observe(container);

    const existing = document.getElementById("cloudflare-turnstile-api") as HTMLScriptElement | null;
    if (window.turnstile) {
      renderWidget();
    } else if (existing) {
      activeScript = existing;
      existing.addEventListener("load", renderWidget);
      existing.addEventListener("error", onScriptError);
    } else {
      addedScript = document.createElement("script");
      addedScript.id = "cloudflare-turnstile-api";
      addedScript.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      addedScript.async = true;
      addedScript.defer = true;
      activeScript = addedScript;
      addedScript.addEventListener("load", renderWidget);
      addedScript.addEventListener("error", onScriptError);
      document.head.appendChild(addedScript);
    }
    return () => {
      disposed = true;
      observer?.disconnect();
      activeScript?.removeEventListener("load", renderWidget);
      activeScript?.removeEventListener("error", onScriptError);
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      if (addedScript && !window.turnstile) addedScript.remove();
    };
  }, [siteKey, resetKey]);

  if (!siteKey) return <p className="turnstile-unavailable" role="alert">Verification is temporarily unavailable. Please contact the host.</p>;
  return <div className="turnstile-wrap"><div className="turnstile-widget" ref={containerRef} /></div>;
}
