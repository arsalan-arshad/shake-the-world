"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { CONFIG, generateStars, type StarSpawn } from "@stw/shared";
import styles from "./spotlight.module.css";

type SpotlightPayload = {
  spotlight: {
    id: string;
    handle: string | null;
    name: string | null;
    reason: string | null;
    endsAt: string;
  } | null;
  fanWall: Array<{
    id: string;
    message: string;
    fromHandle: string | null;
    fromName: string | null;
  }>;
  flags: { fanWall: boolean; heist: boolean };
  config?: {
    fanWallCost: number;
    heistEntryCost: number;
    heistDurationMs: number;
    heistWinThreshold: number;
  };
};

type HeistSession = {
  id: string;
  seed: string;
  durationMs: number;
  winThreshold: number;
};

export function SpotlightClient() {
  const [data, setData] = useState<SpotlightPayload | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [heist, setHeist] = useState<HeistSession | null>(null);
  const [playing, setPlaying] = useState(false);
  const [stars, setStars] = useState<StarSpawn[]>([]);
  const [visible, setVisible] = useState<StarSpawn[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const eventsRef = useRef<Array<{ t: number; x: number; y: number }>>([]);
  const startRef = useRef(0);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const refresh = useCallback(async () => {
    const [spotRes, sessionRes] = await Promise.all([
      fetch("/api/spotlight"),
      fetch("/api/auth/session"),
    ]);
    if (spotRes.ok) setData(await spotRes.json());
    const session = sessionRes.ok
      ? ((await sessionRes.json()) as { user?: unknown })
      : null;
    if (session?.user) {
      const orbRes = await fetch("/api/me/orbs");
      if (orbRes.ok) {
        const o = await orbRes.json();
        setBalance(o.balance ?? null);
      }
    } else {
      setBalance(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function postFanWall(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const res = await fetch("/api/spotlight", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Fan wall failed");
      return;
    }
    setMessage("");
    setInfo("Cheer posted.");
    if (typeof body.balance === "number") setBalance(body.balance);
    void refresh();
  }

  async function startHeist() {
    setError(null);
    setInfo(null);
    const res = await fetch("/api/heists", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Could not start heist");
      return;
    }
    if (typeof body.balance === "number") setBalance(body.balance);
    const session: HeistSession = {
      id: body.heist.id,
      seed: body.heist.seed,
      durationMs: body.heist.durationMs ?? CONFIG.heist.durationMs,
      winThreshold: body.heist.winThreshold ?? CONFIG.heist.winThreshold,
    };
    setHeist(session);
    eventsRef.current = [];
    const timeline = generateStars(session.seed);
    setStars(timeline);
    setVisible([]);
    setElapsed(0);
    setPlaying(true);
    startRef.current = performance.now();
  }

  useEffect(() => {
    if (!playing || !heist) return;
    let raf = 0;
    let cancelled = false;
    const session = heist;
    const tick = () => {
      const t = performance.now() - startRef.current;
      setElapsed(t);
      setVisible(stars.filter((s) => s.t <= t && s.t > t - 700));
      if (t >= session.durationMs) {
        setPlaying(false);
        void (async () => {
          const res = await fetch("/api/heists", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              heistId: session.id,
              seed: session.seed,
              events: eventsRef.current,
            }),
          });
          if (cancelled) return;
          const body = await res.json().catch(() => ({}));
          if (!res.ok) {
            setError(body.error ?? "Replay failed");
            return;
          }
          setInfo(
            body.won
              ? `Heist won — ${body.score} stars! Spotlight is yours.`
              : `Heist lost — ${body.score}/${body.threshold} stars.`,
          );
          setHeist(null);
          void refresh();
        })();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [playing, heist, stars, refresh]);

  function onStagePointer(e: ReactPointerEvent<HTMLDivElement>) {
    if (!playing || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const t = performance.now() - startRef.current;
    eventsRef.current.push({
      t,
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    });
  }

  const mc = data?.spotlight;

  return (
    <div className={styles.wrap}>
      <p className={styles.kicker}>Main Character</p>
      <div className={styles.beam} aria-hidden />
      {mc ? (
        <>
          <h1 className={styles.title}>{mc.handle || mc.name || "Spotlight"}</h1>
          <p className={styles.sub}>
            24h beam{mc.reason ? ` · ${mc.reason}` : ""}. Ends{" "}
            {new Date(mc.endsAt).toLocaleString()}.
          </p>
        </>
      ) : (
        <>
          <h1 className={styles.title}>No beam yet</h1>
          <p className={styles.sub}>
            After today&apos;s reveal, the top swinger (or task creator) gets the
            spotlight.
          </p>
        </>
      )}

      <p className={styles.balance}>
        Orbs: {balance ?? "—"}
      </p>

      {error ? <p className={styles.error}>{error}</p> : null}
      {info ? <p className={styles.meta}>{info}</p> : null}

      {mc && data?.flags.fanWall ? (
        <form className={styles.form} onSubmit={postFanWall}>
          <label className={styles.meta} htmlFor="cheer">
            Fan wall ({data.config?.fanWallCost ?? 1} orb)
          </label>
          <textarea
            id="cheer"
            className={styles.textarea}
            rows={2}
            maxLength={CONFIG.spotlight.fanWallMaxLen}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Leave a cheer…"
          />
          <div className={styles.actions}>
            <button className={styles.btn} type="submit">
              Post cheer
            </button>
          </div>
        </form>
      ) : null}

      <section className={styles.wall} aria-label="Fan wall">
        {(data?.fanWall ?? []).map((m) => (
          <p key={m.id} className={styles.msg}>
            <strong>{m.fromHandle || m.fromName || "anon"}</strong> — {m.message}{" "}
            <button
              type="button"
              className={styles.btnGhost}
              onClick={() => {
                void (async () => {
                  setError(null);
                  const res = await fetch("/api/reports", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                      targetType: "fan_wall",
                      targetId: m.id,
                      reason: "Fan wall report",
                    }),
                  });
                  const body = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    setError(body.error ?? "Report failed");
                    return;
                  }
                  setInfo("Report filed — mods will review.");
                })();
              }}
            >
              Report
            </button>
          </p>
        ))}
      </section>

      {mc && data?.flags.heist ? (
        <section>
          <p className={styles.sub}>
            Spotlight Heist — catch {data.config?.heistWinThreshold ?? 6} stars in{" "}
            {(data.config?.heistDurationMs ?? 30_000) / 1000}s. Server replays your
            taps. Entry {data.config?.heistEntryCost ?? 5} orbs.
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.btn}
              onClick={() => void startHeist()}
              disabled={playing}
            >
              {playing ? "Playing…" : "Start Star Catcher"}
            </button>
          </div>
          {(playing || heist) && (
            <div
              ref={stageRef}
              className={styles.stage}
              onPointerDown={onStagePointer}
              role="application"
              aria-label="Star Catcher playfield"
            >
              <div className={styles.hud}>
                {(elapsed / 1000).toFixed(1)}s · taps {eventsRef.current.length}
              </div>
              {visible.map((s) => (
                <span
                  key={s.index}
                  className={styles.star}
                  style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}

      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/shake">Shake Hour</Link>
        <Link href="/reveal">Reveal</Link>
      </nav>
    </div>
  );
}
