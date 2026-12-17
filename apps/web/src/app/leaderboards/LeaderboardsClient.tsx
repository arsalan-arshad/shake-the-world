"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./leaderboards.module.css";

type Tab = "cities" | "teams" | "players" | "history";

type Payload = {
  season: { number: number; name: string; status: string };
  cities: Array<{
    id: string;
    name: string;
    countryCode: string;
    epicenterWins: number;
    peakMagnitude: number | null;
  }>;
  teams: {
    hero: { count: number; fame: number };
    villain: { count: number; fame: number };
  };
  players: Array<{
    userId: string;
    team: string;
    fame: number;
    handle: string | null;
    name: string | null;
    isGhost: boolean;
  }>;
  history: Array<{
    roundId: string;
    dayKey: string;
    magnitude: number | null;
    title: string;
    epicenter: string | null;
  }>;
};

export function LeaderboardsClient() {
  const [tab, setTab] = useState<Tab>("cities");
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/leaderboards");
    if (!res.ok) {
      setError("Could not load leaderboards");
      return;
    }
    setData((await res.json()) as Payload);
    setError(null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <div className={styles.wrap}>
      <p className={styles.kicker}>Competition</p>
      <h1 className={styles.title}>Leaderboards</h1>
      <p className={styles.sub}>
        Cities by epicenter wins, Heroes vs Villains Fame, player Fame, and
        shake history.
      </p>
      {data ? (
        <p className={styles.meta}>
          {data.season.name} · {data.season.status}
        </p>
      ) : null}
      {error ? <p className={styles.meta}>{error}</p> : null}

      <div className={styles.tabs} role="tablist">
        {(
          [
            ["cities", "Cities"],
            ["teams", "Teams"],
            ["players", "Players"],
            ["history", "History"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? styles.tabActive : styles.tab}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {!data && !error ? <p className={styles.meta}>Loading…</p> : null}

      {data && tab === "cities" ? (
        <ul className={styles.list}>
          {data.cities.map((c, i) => (
            <li key={c.id}>
              <span className={styles.rank}>{i + 1}</span>
              <div>
                <p className={styles.name}>
                  {c.name}{" "}
                  <span className={styles.meta}>{c.countryCode}</span>
                </p>
                <p className={styles.meta}>
                  Peak{" "}
                  {c.peakMagnitude != null
                    ? `M${c.peakMagnitude.toFixed(1)}`
                    : "—"}
                </p>
              </div>
              <p className={styles.score}>{c.epicenterWins} wins</p>
            </li>
          ))}
        </ul>
      ) : null}

      {data && tab === "teams" ? (
        <div className={styles.teams}>
          <div className={styles.team}>
            <h2>Heroes</h2>
            <p className={styles.score}>{data.teams.hero.fame} Fame</p>
            <p className={styles.meta}>{data.teams.hero.count} players</p>
          </div>
          <div className={styles.team}>
            <h2>Villains</h2>
            <p className={styles.score}>{data.teams.villain.fame} Fame</p>
            <p className={styles.meta}>{data.teams.villain.count} players</p>
          </div>
        </div>
      ) : null}

      {data && tab === "players" ? (
        data.players.length === 0 ? (
          <p className={styles.meta}>
            No season memberships yet — join a team on{" "}
            <Link href="/season">Season</Link>.
          </p>
        ) : (
          <ul className={styles.list}>
            {data.players.map((p, i) => (
              <li key={p.userId}>
                <span className={styles.rank}>{i + 1}</span>
                <div>
                  <p className={styles.name}>
                    {p.handle ? `@${p.handle}` : p.name ?? "Player"}
                    {p.isGhost ? " · ghost" : ""}
                  </p>
                  <p className={styles.meta}>{p.team}s</p>
                </div>
                <p className={styles.score}>{p.fame}</p>
              </li>
            ))}
          </ul>
        )
      ) : null}

      {data && tab === "history" ? (
        data.history.length === 0 ? (
          <p className={styles.meta}>
            No shakes yet. History fills after the first reveal.
          </p>
        ) : (
          <ul className={styles.list}>
            {data.history.map((h, i) => (
              <li key={h.roundId}>
                <span className={styles.rank}>{i + 1}</span>
                <Link
                  className={styles.historyLink}
                  href={`/history/${h.roundId}`}
                >
                  <p className={styles.name}>{h.title}</p>
                  <p className={styles.meta}>
                    Day {h.dayKey}
                    {h.epicenter ? ` · ${h.epicenter}` : ""}
                  </p>
                </Link>
                <p className={styles.score}>
                  M{(h.magnitude ?? 0).toFixed(1)}
                </p>
              </li>
            ))}
          </ul>
        )
      ) : null}

      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/season">Season</Link>
        <Link href="/history">History</Link>
        <Link href="/vote">Vote</Link>
        <Link href="/profile">Profile</Link>
      </nav>
    </div>
  );
}
