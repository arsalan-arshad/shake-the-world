"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import type { QuakeFxPayload } from "@stw/shared";
import { useQuakeFx } from "@/lib/quake-fx";
import styles from "./reveal.module.css";

export function RevealClient({ initialRoundId }: { initialRoundId: string | null }) {
  const { fx, source } = useQuakeFx({ roundId: initialRoundId, pollMs: 12_000 });
  const [shaking, setShaking] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);

  useEffect(() => {
    if (!fx) return;
    if (fx.roundId === lastId) return;
    setLastId(fx.roundId);
    setShaking(true);
    const t = setTimeout(() => setShaking(false), fx.durationMs);
    return () => clearTimeout(t);
  }, [fx, lastId]);

  return (
    <div
      className={`${styles.wrap} ${shaking ? styles.shake : ""}`}
      style={
        fx
          ? ({
              ["--stw-amp" as string]: String(fx.shakeAmp),
              ["--stw-quake-ms" as string]: `${fx.durationMs}ms`,
            } as CSSProperties)
          : undefined
      }
    >
      <p className={styles.kicker}>Quake reveal</p>
      {fx ? (
        <RevealBody fx={fx} source={source} />
      ) : (
        <p className={styles.waiting}>
          Waiting for today&apos;s magnitude… the planet holds still until
          compute finishes.
        </p>
      )}
      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/shake">Shake Hour</Link>
      </nav>
    </div>
  );
}

function RevealBody({
  fx,
  source,
}: {
  fx: QuakeFxPayload;
  source: "socket" | "api" | null;
}) {
  return (
    <>
      <h1 className={styles.title}>{fx.title}</h1>
      <p className={styles.mag}>M{fx.magnitude.toFixed(1)}</p>
      <p className={styles.badge}>{fx.intensity}</p>
      <p className={styles.sub}>
        {fx.epicenter.name
          ? `Epicenter near ${fx.epicenter.name}.`
          : "Epicenter unsettled — city trust still pooling."}{" "}
        Effective weight {fx.pEff.toFixed(1)} · impact {fx.impact.toFixed(2)}.
      </p>
      <p className={styles.meta}>
        Day {fx.dayKey}
        {source ? ` · via ${source}` : ""}
      </p>
    </>
  );
}
