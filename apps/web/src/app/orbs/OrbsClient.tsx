"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./orbs.module.css";

type Mission = {
  id: string;
  label: string;
  description: string;
  href: string;
  done: boolean;
};

type Payload = {
  balance: number;
  fame: number;
  handle: string | null;
  streak: {
    current: number;
    bonusCredited: number;
    lastMilestone: { days: number; reward: number } | null;
    nextMilestone: { days: number; reward: number } | null;
    milestones: ReadonlyArray<{ days: number; reward: number }>;
  };
  missions: Mission[];
  ledger: Array<{
    id: string;
    delta: number;
    reason: string;
    createdAt: string;
  }>;
  config: { dailyLogin: number };
};

export function OrbsClient() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/me/orbs");
    if (res.status === 401) {
      window.location.assign(
        `/sign-in?callbackUrl=${encodeURIComponent("/orbs")}`,
      );
      return;
    }
    if (!res.ok) {
      setError("Could not load orbs.");
      return;
    }
    setData((await res.json()) as Payload);
    setError(null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const doneCount = data?.missions.filter((m) => m.done).length ?? 0;
  const totalMissions = data?.missions.length ?? 0;

  return (
    <div>
      <p className={styles.kicker}>Attention orbs</p>
      <h1 className={styles.title}>Orbs &amp; streaks</h1>
      <p className={styles.sub}>
        Earn orbs from missions, streaks, and invites. Spend them to swing votes
        or boost players — never for real money.
      </p>

      {error ? <p className={styles.error}>{error}</p> : null}

      {data ? (
        <>
          <div className={styles.hero}>
            <div className={styles.balance}>
              <strong>{data.balance}</strong>
              <span>orbs</span>
            </div>
            <div className={styles.streakBlock}>
              <strong className={styles.streakNum}>{data.streak.current}</strong>
              <span className={styles.meta}>day streak</span>
              {data.streak.bonusCredited > 0 ? (
                <span className={styles.bonus}>
                  +{data.streak.bonusCredited} streak bonus
                </span>
              ) : null}
              {data.streak.nextMilestone ? (
                <span className={styles.meta}>
                  Next: {data.streak.nextMilestone.days}d → +
                  {data.streak.nextMilestone.reward}
                </span>
              ) : (
                <span className={styles.meta}>All streak milestones claimed</span>
              )}
            </div>
          </div>

          <section className={styles.section} aria-labelledby="missions-heading">
            <h2 id="missions-heading" className={styles.sectionTitle}>
              Today&apos;s missions
            </h2>
            <p className={styles.meta}>
              {doneCount}/{totalMissions} complete · daily login +
              {data.config.dailyLogin}
            </p>
            <ul className={styles.missions}>
              {data.missions.map((m) => (
                <li
                  key={m.id}
                  className={m.done ? styles.missionDone : styles.mission}
                >
                  <div>
                    <p className={styles.missionLabel}>
                      {m.done ? "Done · " : ""}
                      {m.label}
                    </p>
                    <p className={styles.missionDesc}>{m.description}</p>
                  </div>
                  {!m.done ? (
                    <Link className={styles.missionCta} href={m.href}>
                      Go
                    </Link>
                  ) : (
                    <span className={styles.check} aria-hidden>
                      ✓
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.section} aria-labelledby="milestones-heading">
            <h2 id="milestones-heading" className={styles.sectionTitle}>
              Streak milestones
            </h2>
            <ol className={styles.milestones}>
              {data.streak.milestones.map((m) => {
                const hit = data.streak.current >= m.days;
                return (
                  <li key={m.days} className={hit ? styles.hit : undefined}>
                    <span>
                      {m.days} days
                    </span>
                    <span>+{m.reward} orbs</span>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className={styles.section} aria-labelledby="ledger-heading">
            <h2 id="ledger-heading" className={styles.sectionTitle}>
              Recent ledger
            </h2>
            <ul className={styles.ledger}>
              {data.ledger.map((row) => (
                <li key={row.id}>
                  <span className={row.delta >= 0 ? styles.pos : styles.neg}>
                    {row.delta >= 0 ? "+" : ""}
                    {row.delta}
                  </span>
                  <span className={styles.reason}>{row.reason}</span>
                  <time dateTime={row.createdAt}>
                    {new Date(row.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <p className={styles.meta}>Loading…</p>
      )}

      <nav className={styles.links}>
        <Link href="/profile">Profile</Link>
        <Link href="/vote">Vote</Link>
        <Link href="/friends">Friends</Link>
        <Link href="/spotlight">Spotlight</Link>
        <Link href="/">Home</Link>
      </nav>
    </div>
  );
}
