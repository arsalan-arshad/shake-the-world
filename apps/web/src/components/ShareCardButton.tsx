"use client";

import { useState } from "react";
import { shareCardUrl } from "@/lib/settings";

type Props = {
  kind: "shake" | "big-bang" | "relic" | "revive" | "profile";
  roundId?: string | null;
  slug?: string;
  handle?: string | null;
  label?: string;
};

/** Opens / downloads a 1080×1920 OG share card (respects privacy toggle). */
export function ShareCardButton({
  kind,
  roundId,
  slug,
  handle,
  label = "Share card",
}: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onShare() {
    setBusy(true);
    setMsg(null);
    try {
      const url = shareCardUrl(kind, { roundId, slug, handle });
      if (navigator.share) {
        try {
          await navigator.share({
            title: "Shake the World",
            text: "We shook the real internet.",
            url,
          });
          setBusy(false);
          return;
        } catch {
          /* fall through to open */
        }
      }
      window.open(url, "_blank", "noopener,noreferrer");
      setMsg("Card opened — save or share the image.");
    } catch {
      setMsg("Could not build share card.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 4 }}>
      <button type="button" onClick={() => void onShare()} disabled={busy}>
        {busy ? "Building…" : label}
      </button>
      {msg ? (
        <span style={{ fontSize: "0.8rem", opacity: 0.7 }}>{msg}</span>
      ) : null}
    </span>
  );
}
