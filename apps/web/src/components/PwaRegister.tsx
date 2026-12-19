"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * Soft install prompt. Serwist auto-registers `/sw.js` in production
 * (`register: true` default in next.config).
 */
export function PwaRegister() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  if (!show || !deferred) return null;

  return (
    <div
      style={{
        position: "fixed",
        zIndex: 40,
        top: "1rem",
        right: "1rem",
        left: "auto",
        maxWidth: "16rem",
        padding: "0.85rem 1rem",
        background: "color-mix(in oklab, #071018 92%, transparent)",
        border: "1px solid color-mix(in oklab, #e8f1ff 30%, transparent)",
        color: "#e8f1ff",
        fontSize: "0.9rem",
        display: "grid",
        gap: "0.55rem",
      }}
    >
      <span>Install Shake the World for offline home + share cards.</span>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button
          type="button"
          onClick={async () => {
            await deferred.prompt();
            setShow(false);
            setDeferred(null);
          }}
        >
          Install
        </button>
        <button
          type="button"
          onClick={() => {
            setShow(false);
            setDeferred(null);
          }}
        >
          Not now
        </button>
      </div>
    </div>
  );
}
