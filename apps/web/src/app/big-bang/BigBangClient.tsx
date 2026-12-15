"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { bigBangTimeline, survivesTimeline } from "@stw/shared";
import { ShareCardButton } from "@/components/ShareCardButton";
import styles from "./big-bang.module.css";

type Payload = {
  season: {
    number: number;
    name: string;
    status: string;
    dayIndex: number;
    megaAttempts: number;
    planetSeed: string | null;
  } | null;
  mega: {
    magnitude: number | null;
    status: string;
    dayKey: string;
    title: string | null;
  } | null;
  latestRollover: {
    bigBang: boolean;
    magnitude: number;
    planetSeed: string | null;
  } | null;
  stressBonusPreview: number;
  config: {
    bigBangThreshold: number;
    durationMs: number;
    shardsLow: number;
    dayIndex: number;
  };
};

export function BigBangClient() {
  const [data, setData] = useState<Payload | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [mode, setMode] = useState<"bang" | "survives">("bang");

  const refresh = useCallback(async () => {
    const res = await fetch("/api/big-bang");
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!playing || !data) return;
    const start = performance.now();
    const dur = data.config.durationMs;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, data]);

  const frame = useMemo(() => {
    return mode === "bang"
      ? bigBangTimeline(progress)
      : survivesTimeline(progress);
  }, [mode, progress]);

  const shardCount = data?.config.shardsLow ?? 24;

  function play(next: "bang" | "survives") {
    setMode(next);
    setProgress(0);
    setPlaying(true);
  }

  return (
    <div>
      {data?.season ? (
        <p className={styles.muted}>
          {data.season.name} · day {data.season.dayIndex}/
          {data.config.dayIndex}+ · {data.season.status} · mega attempts{" "}
          {data.season.megaAttempts} · B≈{data.stressBonusPreview.toFixed(2)}
        </p>
      ) : (
        <p className={styles.muted}>No active season.</p>
      )}

      {data?.mega ? (
        <p>
          Latest Mega: {data.mega.title ?? data.mega.dayKey} ·{" "}
          {data.mega.magnitude != null
            ? `M${data.mega.magnitude.toFixed(1)}`
            : data.mega.status}
        </p>
      ) : (
        <p className={styles.muted}>
          Mega Shake schedules on day {data?.config.dayIndex ?? 28} (or overtime).
        </p>
      )}

      {data?.latestRollover ? (
        <p>
          Last rollover:{" "}
          {data.latestRollover.bigBang ? "Big Bang" : "survive"} · M
          {data.latestRollover.magnitude.toFixed(1)}
          {data.latestRollover.planetSeed
            ? ` · seed ${data.latestRollover.planetSeed}`
            : ""}
        </p>
      ) : null}

      <div className={styles.stage} aria-label="Big Bang cinematic">
        <div
          className={styles.planet}
          style={{
            transform: `scale(${1 + frame.shardBurst * 0.8})`,
            opacity: frame.phase === "fade" || frame.phase === "new_planet" ? 0.2 : 1,
          }}
        />
        {Array.from({ length: shardCount }).map((_, i) => {
          const ang = (i / shardCount) * Math.PI * 2;
          const dist = 20 + frame.shardBurst * 90;
          return (
            <span
              key={i}
              className={styles.shard}
              style={{
                left: `calc(50% + ${Math.cos(ang) * dist}px)`,
                top: `calc(50% + ${Math.sin(ang) * dist}px)`,
                opacity: frame.shardBurst,
              }}
            />
          );
        })}
        {frame.flash > 0.05 ? (
          <div className={styles.flash} style={{ opacity: frame.flash * 0.85 }} />
        ) : null}
      </div>
      <p className={styles.muted}>
        Phase: {frame.phase} · {Math.round(progress * 100)}%
      </p>

      <div className={styles.row}>
        <button className={styles.btn} type="button" onClick={() => play("bang")}>
          Play Big Bang
        </button>
        <button
          className={styles.btn}
          type="button"
          onClick={() => play("survives")}
        >
          Play survives
        </button>
        {playing ? (
          <button
            className={styles.btn}
            type="button"
            onClick={() => {
              setProgress(1);
              setPlaying(false);
            }}
          >
            Skip
          </button>
        ) : null}
      </div>

      <div className={styles.row}>
        <ShareCardButton kind="big-bang" label="Share Big Bang card" />
      </div>

      <nav className={styles.links}>
        <Link href="/relics">Relics</Link>
        <Link href="/season/archive">Season archive</Link>
        <Link href="/settings">Settings</Link>
        <Link href="/">Home</Link>
      </nav>
    </div>
  );
}
