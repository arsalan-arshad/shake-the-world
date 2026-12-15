"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./raid.module.css";

type Target = {
  id: string;
  handle: string;
  platform: string;
  displayName: string;
  publicUrl: string | null;
  kind: string;
  nominations: { count: number; threshold: number; ready: boolean };
};

type Payload = {
  enabled: boolean;
  targets: Target[];
  raid: {
    id: string;
    status: string;
    winnerTeam: string | null;
    liveDelta: number | null;
    target: {
      handle: string;
      displayName: string;
      publicUrl: string | null;
      platform: string;
    };
  } | null;
  me: { team: string | null };
  disclaimer: string;
  config: { nominationOrbCost: number; nominationThreshold: number };
};

export function RaidClient() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/real-world");
    if (!res.ok) {
      setError("Could not load raid state");
      return;
    }
    setData((await res.json()) as Payload);
    setError(null);
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 8_000);
    return () => clearInterval(t);
  }, [refresh]);

  async function nominate(targetId: string) {
    setBusy(true);
    setError(null);
    setInfo(null);
    const res = await fetch("/api/real-world/nominate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ targetId }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Nominate failed");
      return;
    }
    setInfo(
      body.alreadyNominated
        ? "Already nominated."
        : `Nomination counted (${body.progress?.count ?? "?"}/${body.progress?.threshold ?? "?"}).`,
    );
    void refresh();
  }

  if (!data) {
    return <p className={styles.muted}>Loading…</p>;
  }

  const team = data.me.team;

  return (
    <div className={styles.panel}>
      {!data.enabled ? (
        <p className={styles.error}>
          Kill switch on — real-world raids are disabled.
        </p>
      ) : null}

      <p className={styles.muted}>
        Your team: {team ?? "none (join a season first)"} · Nominate costs{" "}
        {data.config.nominationOrbCost} orbs · threshold{" "}
        {data.config.nominationThreshold}
      </p>

      {data.raid ? (
        <div className={styles.card}>
          <h2>Open raid · @{data.raid.target.handle}</h2>
          <p>
            Status {data.raid.status}
            {data.raid.winnerTeam
              ? ` · winner ${data.raid.winnerTeam}s`
              : ""}
          </p>
          {data.raid.liveDelta != null ? (
            <p className={styles.delta}>
              Δ followers {data.raid.liveDelta > 0 ? "+" : ""}
              {data.raid.liveDelta}
            </p>
          ) : (
            <p className={styles.muted}>Waiting for admin follower snapshots…</p>
          )}
          <p className={styles.disclaimer}>{data.disclaimer}</p>
          {team === "villain" ? (
            <p>
              Villains: open the public profile and <strong>unfollow</strong>{" "}
              manually.
            </p>
          ) : team === "hero" ? (
            <p>
              Heroes: <strong>Counter Shake</strong> — follow the paired public
              account (or this one if unpaired) by hand.
            </p>
          ) : (
            <p>Join Heroes or Villains on /season to take a side.</p>
          )}
          {data.raid.target.publicUrl ? (
            <a
              className={styles.btn}
              href={data.raid.target.publicUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open public profile
            </a>
          ) : null}
          <p className={styles.muted}>
            Then head to{" "}
            <Link href="/shake">Shake Hour</Link> for proof.
          </p>
        </div>
      ) : null}

      <div className={styles.card}>
        <h2>Approved targets</h2>
        {data.targets.length === 0 ? (
          <p className={styles.muted}>No eligible targets right now.</p>
        ) : (
          data.targets.map((t) => (
            <div key={t.id} className={styles.row}>
              <span>
                @{t.handle} ({t.kind}/{t.platform}) · noms{" "}
                {t.nominations.count}/{t.nominations.threshold}
                {t.nominations.ready ? " · ready" : ""}
              </span>
              {t.publicUrl ? (
                <a href={t.publicUrl} target="_blank" rel="noreferrer">
                  profile
                </a>
              ) : null}
              <button
                className={styles.btn}
                type="button"
                disabled={busy || !data.enabled || team !== "villain"}
                onClick={() => void nominate(t.id)}
              >
                Nominate
              </button>
            </div>
          ))
        )}
      </div>

      {error ? <p className={styles.error}>{error}</p> : null}
      {info ? <p className={styles.ok}>{info}</p> : null}

      <nav className={styles.links}>
        <Link href="/season">Season</Link>
        <Link href="/shake">Shake Hour</Link>
        <Link href="/">Home</Link>
      </nav>
    </div>
  );
}
