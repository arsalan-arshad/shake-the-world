"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./boss.module.css";

type BossPayload = {
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    status: string;
    weekKey: string;
    hpRatio: number;
  } | null;
  slop: Array<{
    cityName: string | null;
    orbEarnPenalty: number;
    endsAt: string | null;
  }>;
  recentHits: Array<{ damage: number; createdAt: string }>;
};

type DaresPayload = {
  open: {
    title: string;
    progress: number;
    goalTarget: number;
  } | null;
  activeSkin: { skinKey: string; title: string | null; endsAt: string | null };
};

export function BossClient() {
  const [boss, setBoss] = useState<BossPayload | null>(null);
  const [dares, setDares] = useState<DaresPayload | null>(null);

  const refresh = useCallback(async () => {
    const [b, d] = await Promise.all([
      fetch("/api/boss"),
      fetch("/api/dares"),
    ]);
    if (b.ok) setBoss(await b.json());
    if (d.ok) setDares(await d.json());
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 10_000);
    return () => clearInterval(t);
  }, [refresh]);

  return (
    <div className={styles.panel}>
      {boss?.boss ? (
        <>
          <p>
            {boss.boss.name} · {boss.boss.status} · {boss.boss.weekKey}
          </p>
          <div className={styles.barTrack} aria-label="Boss HP">
            <div
              className={styles.barFill}
              style={{ width: `${Math.max(0, boss.boss.hpRatio) * 100}%` }}
            />
          </div>
          <p className={styles.muted}>
            HP {boss.boss.hp} / {boss.boss.maxHp}
          </p>
        </>
      ) : (
        <p className={styles.muted}>No boss spawned yet — next round create will.</p>
      )}

      {boss?.recentHits?.length ? (
        <div>
          <h2>Recent hits</h2>
          <ul className={styles.list}>
            {boss.recentHits.map((h, i) => (
              <li key={`${h.createdAt}-${i}`}>
                −{h.damage} @ {new Date(h.createdAt).toLocaleString()}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div>
        <h2>Slop zones</h2>
        {boss?.slop?.length ? (
          <ul className={styles.list}>
            {boss.slop.map((s, i) => (
              <li key={i}>
                {s.cityName ?? "city"} · −{Math.round(s.orbEarnPenalty * 100)}%
                orbs
                {s.endsAt ? ` · until ${new Date(s.endsAt).toLocaleString()}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>Planet clear of slop.</p>
        )}
      </div>

      <div>
        <h2>World Dares</h2>
        {dares?.open ? (
          <p>
            Open: {dares.open.title} · {dares.open.progress}/
            {dares.open.goalTarget}
          </p>
        ) : (
          <p className={styles.muted}>No dare in the current vote window.</p>
        )}
        <p className={styles.muted}>
          Skin: {dares?.activeSkin.skinKey ?? "default"}
          {dares?.activeSkin.endsAt
            ? ` until ${new Date(dares.activeSkin.endsAt).toLocaleString()}`
            : ""}
        </p>
      </div>

      <nav className={styles.links}>
        <Link href="/inventory">Inventory</Link>
        <Link href="/reveal">Reveal</Link>
        <Link href="/">Home</Link>
      </nav>
    </div>
  );
}
