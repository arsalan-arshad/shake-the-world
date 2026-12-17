"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./history.module.css";

type ShakeRow = {
  roundId: string;
  dayKey: string;
  magnitude: number | null;
  title: string;
  epicenter: { id: string; name: string | null; slug: string | null } | null;
  createdAt: string;
};

export function HistoryClient() {
  const [rows, setRows] = useState<ShakeRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/history?limit=30");
    if (!res.ok) {
      setError("Could not load shake history");
      return;
    }
    const json = (await res.json()) as { shakes: ShakeRow[] };
    setRows(json.shakes);
    setError(null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <div className={styles.wrap}>
      <p className={styles.kicker}>Archive</p>
      <h1 className={styles.title}>Shake history</h1>
      <p className={styles.sub}>
        Past magnitudes with epicenter and date. Open any row to replay the
        quake reveal.
      </p>

      {error ? <p className={styles.meta}>{error}</p> : null}

      {rows && rows.length === 0 ? (
        <p className={styles.meta}>
          No shakes recorded yet. Once a daily round reaches reveal, it lands
          here.
        </p>
      ) : null}

      {rows && rows.length > 0 ? (
        <ul className={styles.list}>
          {rows.map((r) => (
            <li key={r.roundId}>
              <Link className={styles.item} href={`/history/${r.roundId}`}>
                <p className={styles.mag}>
                  M{(r.magnitude ?? 0).toFixed(1)}
                </p>
                <p className={styles.itemTitle}>{r.title}</p>
                <p className={styles.meta}>
                  Day {r.dayKey}
                  {r.epicenter?.name ? ` · ${r.epicenter.name}` : ""}
                  {` · ${new Date(r.createdAt).toLocaleString()}`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {!rows && !error ? <p className={styles.meta}>Loading…</p> : null}

      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/reveal">Latest reveal</Link>
        <Link href="/leaderboards">Leaderboards</Link>
        <Link href="/vote">Vote</Link>
      </nav>
    </div>
  );
}
