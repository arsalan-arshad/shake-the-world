"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { QuakeFxPayload } from "@stw/shared";
import { ShareCardButton } from "@/components/ShareCardButton";
import styles from "../history.module.css";

export function HistoryDetailClient({ roundId }: { roundId: string }) {
  const [fx, setFx] = useState<QuakeFxPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetch(`/api/rounds/${roundId}/reveal`);
      if (cancelled) return;
      if (res.status === 404) {
        setError("Shake not found");
        return;
      }
      if (!res.ok) {
        setError("Could not load this shake");
        return;
      }
      const data = (await res.json()) as { fx?: QuakeFxPayload };
      setFx(data.fx ?? null);
      setError(data.fx ? null : "Shake not revealed");
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [roundId]);

  return (
    <div className={styles.wrap}>
      <p className={styles.kicker}>Shake detail</p>
      {fx ? (
        <>
          <h1 className={styles.title}>{fx.title}</h1>
          <p className={styles.mag}>M{fx.magnitude.toFixed(1)}</p>
          <p className={styles.sub}>
            {fx.epicenter.name
              ? `Epicenter near ${fx.epicenter.name}.`
              : "Epicenter unsettled."}{" "}
            Day {fx.dayKey} · P_eff {fx.pEff.toFixed(1)} · impact{" "}
            {fx.impact.toFixed(2)}.
          </p>
          <ShareCardButton
            kind="shake"
            roundId={fx.roundId}
            label="Share quake card"
          />
          <p className={styles.meta}>
            <Link href={`/reveal`}>Open live reveal</Link> to feel the quake FX
            again when a new shake lands.
          </p>
        </>
      ) : (
        <p className={styles.meta}>{error ?? "Loading…"}</p>
      )}
      <nav className={styles.links}>
        <Link href="/history">All shakes</Link>
        <Link href="/leaderboards">Leaderboards</Link>
        <Link href="/">Home</Link>
      </nav>
    </div>
  );
}
