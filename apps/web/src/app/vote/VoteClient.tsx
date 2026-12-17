"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnalyticsEvents, track } from "@/lib/analytics";
import styles from "./vote.module.css";

type Option = {
  id: string;
  sortOrder: number;
  voteCount: number | null;
  swingWeight: number | null;
  task: {
    id: string;
    title: string;
    summary: string;
    platform: string;
  };
};

type RoundPayload = {
  serverTime: number;
  round: {
    id: string;
    dayKey: string;
    status: string;
    shakeStartsAt: string | null;
    swingOpen: boolean;
    fogActive: boolean;
    options: Option[];
  } | null;
  me: { optionId: string | null; userId: string } | null;
  config: {
    swingWindowMinutes: number;
    fogLastSeconds: number;
  };
  message?: string;
};

function formatRemaining(ms: number): string {
  if (ms <= 0) return "0:00";
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function VoteClient({ signedIn }: { signedIn: boolean }) {
  const [data, setData] = useState<RoundPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [swingOrbs, setSwingOrbs] = useState(5);
  const [swingOptionId, setSwingOptionId] = useState<string>("");
  const [balance, setBalance] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    const res = await fetch("/api/rounds/current");
    if (!res.ok) {
      setError("Could not load today's vote");
      return;
    }
    const json = (await res.json()) as RoundPayload;
    setData(json);
    setError(null);
    if (!swingOptionId && json.round?.options[0]) {
      setSwingOptionId(json.me?.optionId ?? json.round.options[0].id);
    }
  }, [swingOptionId]);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 4000);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    async function loadOrbs() {
      const res = await fetch("/api/me/orbs");
      if (!res.ok || cancelled) return;
      const json = (await res.json()) as { balance: number };
      setBalance(json.balance);
    }
    void loadOrbs();
    return () => {
      cancelled = true;
    };
  }, [signedIn, msg]);

  async function castVote(optionId: string) {
    if (!signedIn || !data?.round || data.round.status !== "voting") return;
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch(`/api/rounds/${data.round.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId }),
      });
      const json = (await res.json()) as {
        error?: string;
        code?: string;
        ageGatePath?: string;
        changed?: boolean;
        orbsCredited?: number;
      };
      if (res.status === 403 && json.code === "age_gate_required") {
        window.location.href = json.ageGatePath ?? "/age-gate?callbackUrl=/vote";
        return;
      }
      if (!res.ok) {
        setError(json.error ?? "Vote failed");
        return;
      }
      track(AnalyticsEvents.vote, {
        round_id: data.round.id,
        changed: Boolean(json.changed),
      });
      setMsg(
        json.changed
          ? "Vote switched — keep tugging until voting ends."
          : json.orbsCredited
            ? `Voted. +${json.orbsCredited} orbs.`
            : "Vote locked in. You can still change until voting ends.",
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function swing() {
    if (!signedIn || !data?.round || !swingOptionId) return;
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch(`/api/rounds/${data.round.id}/swing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId: swingOptionId, orbs: swingOrbs }),
      });
      const json = (await res.json()) as {
        error?: string;
        code?: string;
        ageGatePath?: string;
        weight?: number;
        balance?: number;
      };
      if (res.status === 403 && json.code === "age_gate_required") {
        window.location.href = json.ageGatePath ?? "/age-gate?callbackUrl=/vote";
        return;
      }
      if (!res.ok) {
        setError(json.error ?? "Swing failed");
        return;
      }
      if (typeof json.balance === "number") setBalance(json.balance);
      setMsg(`Swung with √weight ${json.weight?.toFixed(2) ?? "?"}.`);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const round = data?.round ?? null;
  const voting = round?.status === "voting";
  const fog = Boolean(round?.fogActive);
  const shakeAt = round?.shakeStartsAt
    ? new Date(round.shakeStartsAt).getTime()
    : null;
  const remainMs = shakeAt != null ? Math.max(0, shakeAt - now) : null;
  const totals = round?.options ?? [];
  const visibleVotes = fog
    ? null
    : totals.reduce((n, o) => n + (o.voteCount ?? 0), 0);

  return (
    <div className={styles.wrap}>
      <p className={styles.kicker}>Today&apos;s Vote</p>
      <h1 className={styles.title}>Pick the Shake</h1>
      <p className={styles.sub}>
        Three curated tasks. One vote per player — changeable until close. Last
        minutes unlock orb swings; the final{" "}
        {data?.config.fogLastSeconds ?? 60}s hide the bars in fog.
      </p>

      {!round ? (
        <div className={styles.empty}>
          <p className={styles.meta}>
            {data?.message ?? "No active round yet — check back soon."}
          </p>
          <p className={styles.meta}>
            The daily vote opens when the worker schedule creates today&apos;s
            round. Until then you can still read the rules or browse past
            shakes.
          </p>
          <div className={styles.actions}>
            <Link className={styles.btnGhost} href="/history">
              Shake history
            </Link>
            <Link className={styles.btnGhost} href="/leaderboards">
              Leaderboards
            </Link>
            <Link className={styles.btnGhost} href="/rules">
              Rules
            </Link>
          </div>
        </div>
      ) : (
        <>
          <p className={styles.meta}>
            Day {round.dayKey} · status {round.status}
            {remainMs != null && voting
              ? ` · ${formatRemaining(remainMs)} to Shake Hour`
              : null}
            {signedIn && balance != null ? ` · ${balance} orbs` : null}
          </p>

          {fog ? (
            <p className={styles.fogBanner} role="status">
              Fog is up — live bars are hidden for the last{" "}
              {data?.config.fogLastSeconds ?? 60} seconds. Keep voting and
              swinging.
            </p>
          ) : null}

          <div className={styles.cards}>
            {round.options.map((o) => {
              const selected = data?.me?.optionId === o.id;
              const pct =
                !fog && visibleVotes && visibleVotes > 0 && o.voteCount != null
                  ? Math.round((o.voteCount / visibleVotes) * 100)
                  : 0;
              return (
                <button
                  key={o.id}
                  type="button"
                  className={`${styles.card} ${selected ? styles.cardSelected : ""}`}
                  disabled={!signedIn || !voting || busy}
                  onClick={() => void castVote(o.id)}
                >
                  <p className={styles.platform}>{o.task.platform}</p>
                  <h2 className={styles.cardTitle}>{o.task.title}</h2>
                  <p className={styles.cardSummary}>{o.task.summary}</p>
                  {fog ? (
                    <div className={styles.barFog} aria-hidden />
                  ) : (
                    <div className={styles.barTrack} aria-hidden>
                      <div
                        className={styles.barFill}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                  <p className={styles.tally}>
                    {fog
                      ? "Votes hidden in fog"
                      : `${o.voteCount ?? 0} votes · swing ${Number(o.swingWeight ?? 0).toFixed(2)}`}
                    {selected ? " · your pick" : null}
                  </p>
                </button>
              );
            })}
          </div>

          {voting && round.swingOpen ? (
            <div className={styles.swingPanel}>
              <p className={styles.meta}>
                Tug-of-war is open — spend orbs for √weight in the last{" "}
                {data?.config.swingWindowMinutes ?? 30} minutes.
              </p>
              <div className={styles.swingRow}>
                <label className={styles.label}>
                  Option
                  <select
                    className={styles.select}
                    value={swingOptionId}
                    onChange={(e) => setSwingOptionId(e.target.value)}
                    disabled={!signedIn || busy}
                  >
                    {round.options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.task.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.label}>
                  Orbs
                  <input
                    className={styles.input}
                    type="number"
                    min={1}
                    max={50}
                    value={swingOrbs}
                    onChange={(e) => setSwingOrbs(Number(e.target.value) || 1)}
                    disabled={!signedIn || busy}
                  />
                </label>
                <button
                  type="button"
                  className={styles.btn}
                  disabled={!signedIn || busy}
                  onClick={() => void swing()}
                >
                  Swing
                </button>
              </div>
            </div>
          ) : voting ? (
            <p className={styles.meta}>
              Orb swings unlock in the last{" "}
              {data?.config.swingWindowMinutes ?? 30} minutes before Shake Hour.
            </p>
          ) : (
            <p className={styles.meta}>
              Voting is closed for this round ({round.status}).
            </p>
          )}
        </>
      )}

      {msg ? <p className={styles.msg}>{msg}</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.actions}>
        {!signedIn ? (
          <Link className={styles.btn} href="/sign-in?callbackUrl=/vote">
            Sign in to vote
          </Link>
        ) : null}
        <Link className={styles.btnGhost} href="/spotlight">
          Heist / Spotlight
        </Link>
        <Link className={styles.btnGhost} href="/shake">
          Shake Hour
        </Link>
      </div>

      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/aftershocks">Aftershocks</Link>
        <Link href="/reveal">Reveal</Link>
        <Link href="/rules">Rules</Link>
      </nav>
    </div>
  );
}
