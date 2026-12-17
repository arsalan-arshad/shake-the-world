"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import type { QuakeFxPayload } from "@stw/shared";
import { ShareCardButton } from "@/components/ShareCardButton";
import { useQuakeFx } from "@/lib/quake-fx";
import styles from "./reveal.module.css";

type RealWorldReveal = {
  status: string;
  winnerTeam: string | null;
  dScore: number | null;
  targetHandle: string | null;
  liveDelta: number | null;
  disclaimer: string;
};

export function RevealClient({ initialRoundId }: { initialRoundId: string | null }) {
  const { fx, source, status, emptyMessage } = useQuakeFx({
    roundId: initialRoundId,
    pollMs: 12_000,
  });
  const [shaking, setShaking] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  const [realWorld, setRealWorld] = useState<RealWorldReveal | null>(null);

  useEffect(() => {
    if (!fx) return;
    if (fx.roundId === lastId) return;
    setLastId(fx.roundId);
    setShaking(true);
    const t = setTimeout(() => setShaking(false), fx.durationMs);
    return () => clearTimeout(t);
  }, [fx, lastId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const id = initialRoundId ?? fx?.roundId ?? "latest";
      try {
        const res = await fetch(`/api/rounds/${id}/reveal`);
        if (!res.ok) return;
        const data = (await res.json()) as { realWorld?: RealWorldReveal | null };
        if (!cancelled) setRealWorld(data.realWorld ?? null);
      } catch {
        /* ignore */
      }
    }
    void load();
    const t = setInterval(() => void load(), 12_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [initialRoundId, fx?.roundId]);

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
        <RevealBody fx={fx} source={source} realWorld={realWorld} />
      ) : status === "empty" ? (
        <div className={styles.empty}>
          <h1 className={styles.title}>No quake yet</h1>
          <p className={styles.waiting}>
            {emptyMessage ??
              "No revealed shake yet — the daily round has not finished compute."}
          </p>
          <p className={styles.meta}>
            When the worker schedule is running, vote → Shake Hour → proof →
            reveal will fill this page automatically.
          </p>
          <div className={styles.actions}>
            <Link className={styles.btn} href="/vote">
              Today&apos;s Vote
            </Link>
            <Link className={styles.btnGhost} href="/history">
              Shake history
            </Link>
          </div>
        </div>
      ) : status === "error" ? (
        <p className={styles.waiting}>
          Could not load reveal right now. Retrying…
        </p>
      ) : (
        <p className={styles.waiting}>
          Waiting for today&apos;s magnitude… the planet holds still until
          compute finishes.
        </p>
      )}
      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/vote">Vote</Link>
        <Link href="/history">History</Link>
        <Link href="/leaderboards">Leaderboards</Link>
        <Link href="/aftershocks">Aftershocks</Link>
        <Link href="/shake">Shake Hour</Link>
        <Link href="/raid">Unfollow Raid</Link>
        <Link href="/settings">Settings</Link>
      </nav>
    </div>
  );
}

function RevealBody({
  fx,
  source,
  realWorld,
}: {
  fx: QuakeFxPayload;
  source: "socket" | "api" | null;
  realWorld: RealWorldReveal | null;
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
      {realWorld ? (
        <p className={styles.meta}>
          Unfollow Raid
          {realWorld.targetHandle ? ` · @${realWorld.targetHandle}` : ""}
          {realWorld.liveDelta != null
            ? ` · Δ ${realWorld.liveDelta > 0 ? "+" : ""}${realWorld.liveDelta}`
            : ""}
          {realWorld.winnerTeam ? ` · ${realWorld.winnerTeam}s` : ""}
          {realWorld.dScore != null
            ? ` · D ${realWorld.dScore.toFixed(2)}`
            : ""}
          . {realWorld.disclaimer}
        </p>
      ) : null}
      <p className={styles.meta}>
        Day {fx.dayKey}
        {source ? ` · via ${source}` : ""}
      </p>
      <ShareCardButton kind="shake" roundId={fx.roundId} label="Share quake card" />
    </>
  );
}
