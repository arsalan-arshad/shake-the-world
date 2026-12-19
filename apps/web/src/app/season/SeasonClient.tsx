"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./season.module.css";

type SeasonPayload = {
  season: {
    id: string;
    number: number;
    name: string;
    status: string;
    endsAt: string | null;
  };
  teams: {
    hero: { count: number; fame: number };
    villain: { count: number; fame: number };
  };
  leaders: Array<{
    userId: string;
    team: string;
    fame: number;
    handle: string | null;
    name: string | null;
  }>;
  me: { team: string; fame: number; userFame: number } | null;
  raid: { id: string; endsAt: string | null } | null;
  config: { raidActOrbCost: number };
};

type RaidPayload = {
  raid: {
    id: string;
    endsAt: string | null;
    meters: { attack: number; defend: number; boost: number; heroPower: number };
  } | null;
};

export function SeasonClient() {
  const [data, setData] = useState<SeasonPayload | null>(null);
  const [raid, setRaid] = useState<RaidPayload["raid"]>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    const [sRes, rRes] = await Promise.all([
      fetch("/api/season"),
      fetch("/api/raids"),
    ]);
    if (sRes.ok) {
      const body = (await sRes.json()) as SeasonPayload & {
        season?: SeasonPayload["season"] | null;
      };
      setData(body.season ? (body as SeasonPayload) : null);
      setError(null);
    } else {
      setError("Could not load the season.");
    }
    if (rRes.ok) {
      const body = await rRes.json();
      setRaid(body.raid ?? null);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function join(team: "hero" | "villain") {
    setError(null);
    setInfo(null);
    const res = await fetch("/api/season", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ team }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Join failed");
      return;
    }
    setInfo(
      body.alreadyJoined
        ? `Already on ${body.membership?.team}.`
        : `Joined the ${team}s.`,
    );
    void refresh();
  }

  async function ensureRaid() {
    setError(null);
    const res = await fetch("/api/raids", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Could not open raid");
      return;
    }
    setRaid(body.raid ?? null);
    setInfo(body.created ? "Fame raid opened." : "Raid already running.");
    void refresh();
  }

  async function act(kind: "attack" | "defend" | "boost") {
    if (!raid?.id) {
      setError("No open raid");
      return;
    }
    setError(null);
    const res = await fetch(`/api/raids/${raid.id}/act`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Act failed");
      return;
    }
    setRaid((prev) =>
      prev
        ? {
            ...prev,
            meters: body.meters,
          }
        : prev,
    );
    setInfo(`${kind} · fame ${body.fame ?? "—"} · orbs ${body.balance ?? "—"}`);
    void refresh();
  }

  const heroFame = data?.teams.hero.fame ?? 0;
  const villainFame = data?.teams.villain.fame ?? 0;
  const fameTotal = Math.max(1, heroFame + villainFame);
  const seasonLine = !loaded
    ? "Loading season…"
    : data?.season
      ? `${data.season.status}${
          data.season.endsAt
            ? ` · ends ${new Date(data.season.endsAt).toLocaleDateString()}`
            : ""
        }. Pick a side for the season. Fame is append-only.`
      : "No season is running right now. Check back when the next Heroes vs Villains season opens.";

  return (
    <div className={styles.wrap}>
      <p className={styles.kicker}>Heroes vs Villains</p>
      <h1 className={styles.title}>{data?.season.name ?? "Season"}</h1>
      <p className={styles.sub}>{seasonLine}</p>

      {error ? <p className={styles.error}>{error}</p> : null}
      {info ? <p className={styles.meta}>{info}</p> : null}

      <div className={styles.teams}>
        <div className={styles.team}>
          <h2>Heroes</h2>
          <p className={styles.meta}>
            {data?.teams.hero.count ?? 0} players · {heroFame} fame
          </p>
          <div className={styles.meter} aria-hidden>
            <span style={{ width: `${(heroFame / fameTotal) * 100}%` }} />
          </div>
        </div>
        <div className={styles.team}>
          <h2>Villains</h2>
          <p className={styles.meta}>
            {data?.teams.villain.count ?? 0} players · {villainFame} fame
          </p>
          <div className={styles.meter} aria-hidden>
            <span style={{ width: `${(villainFame / fameTotal) * 100}%` }} />
          </div>
        </div>
      </div>

      {data?.season && !data.me ? (
        <div className={styles.actions}>
          <button type="button" className={styles.btn} onClick={() => void join("hero")}>
            Join Heroes
          </button>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => void join("villain")}
          >
            Join Villains
          </button>
        </div>
      ) : null}
      {data?.me ? (
        <p className={styles.meta}>
          You are a <strong>{data.me.team}</strong> · season fame {data.me.fame} ·
          lifetime {data.me.userFame}
        </p>
      ) : null}

      <section>
        <h2 className={styles.title} style={{ fontSize: "1.35rem" }}>
          Fame raid
        </h2>
        <p className={styles.sub}>
          In-game only: Villains attack, Heroes defend or boost. Costs{" "}
          {data?.config.raidActOrbCost ?? 1} orb · +fame per act. Worker settles
          the winning team when the window ends.
        </p>
        {raid ? (
          <>
            <p className={styles.meta}>
              Attack {raid.meters.attack} · Defend {raid.meters.defend} · Boost{" "}
              {raid.meters.boost}
              {raid.endsAt
                ? ` · ends ${new Date(raid.endsAt).toLocaleString()}`
                : ""}
            </p>
            <div className={styles.actions}>
              {data?.me?.team === "villain" ? (
                <button type="button" className={styles.btn} onClick={() => void act("attack")}>
                  Attack
                </button>
              ) : null}
              {data?.me?.team === "hero" ? (
                <>
                  <button type="button" className={styles.btn} onClick={() => void act("defend")}>
                    Defend
                  </button>
                  <button
                    type="button"
                    className={styles.btnGhost}
                    onClick={() => void act("boost")}
                  >
                    Boost
                  </button>
                </>
              ) : null}
            </div>
          </>
        ) : (
          <button type="button" className={styles.btnGhost} onClick={() => void ensureRaid()}>
            Open fame raid
          </button>
        )}
      </section>

      <section>
        <h2 className={styles.title} style={{ fontSize: "1.35rem" }}>
          Leaderboard
        </h2>
        <ul className={styles.list}>
          {(data?.leaders ?? []).map((l) => (
            <li key={l.userId}>
              <span>
                {l.handle || l.name || l.userId.slice(0, 8)} · {l.team}
              </span>
              <span>{l.fame}</span>
            </li>
          ))}
        </ul>
      </section>

      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/spotlight">Spotlight</Link>
        <Link href="/shake">Shake Hour</Link>
      </nav>
    </div>
  );
}
