"use client";

import type { QualityTier } from "./quality";
import { saveSettings } from "@/lib/settings";
import { useGraphicsStore } from "./store";
import styles from "./WorldView.module.css";

const TIERS: QualityTier[] = ["high", "mid", "low"];

export function QualityControls({ usingLite }: { usingLite: boolean }) {
  const quality = useGraphicsStore((s) => s.quality);
  const mode = useGraphicsStore((s) => s.mode);
  const setQuality = useGraphicsStore((s) => s.setQuality);
  const setMode = useGraphicsStore((s) => s.setMode);

  return (
    <div className={styles.hud} role="group" aria-label="Graphics quality">
      {TIERS.map((tier) => (
        <button
          key={tier}
          type="button"
          className={`${styles.chip} ${quality === tier && !usingLite ? styles.chipActive : ""}`}
          onClick={() => {
            saveSettings({ forceLite: false });
            setMode("webgl");
            setQuality(tier);
          }}
          aria-pressed={quality === tier && !usingLite}
        >
          {tier}
        </button>
      ))}
      <button
        type="button"
        className={`${styles.chip} ${usingLite ? styles.chipActive : ""}`}
        onClick={() => {
          const nextLite = mode !== "lite";
          saveSettings({ forceLite: nextLite });
          setMode(nextLite ? "lite" : "webgl");
        }}
        aria-pressed={usingLite}
      >
        Lite
      </button>
      <p className={styles.hint}>
        {usingLite
          ? "2D fallback — WebGL optional"
          : "Drag to orbit · procedural planet"}
      </p>
    </div>
  );
}
