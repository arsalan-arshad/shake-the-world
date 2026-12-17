"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./aftershocks.module.css";

type AftershockRow = {
  id: string;
  status: string;
  scheduledAt: string;
  magnitudeBonus: number;
  task: {
    id: string;
    title: string;
    summary: string;
    platform: string;
    deepLink: string | null;
  } | null;
};

type Payload = {
  round: {
    id: string;
    dayKey: string;
    status: string;
    magnitude: number | null;
    title: string | null;
  } | null;
  shake: { id: string; baseMagnitude: number } | null;
  parentBonus: number;
  maxBonus: number;
  aftershocks: AftershockRow[];
  me: { completedIds: string[]; userId: string } | null;
};

export function AftershocksClient({ signedIn }: { signedIn: boolean }) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [kind, setKind] = useState<"honour" | "link">("honour");
  const [linkUrl, setLinkUrl] = useState("");

  const refresh = useCallback(async () => {
    const res = await fetch("/api/aftershocks");
    if (!res.ok) {
      setError("Could not load aftershocks");
      return;
    }
    setData((await res.json()) as Payload);
    setError(null);
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 8000);
    return () => clearInterval(t);
  }, [refresh]);

  async function complete(id: string) {
    if (!signedIn) return;
    setBusyId(id);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch(`/api/aftershocks/${id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          linkUrl: kind === "link" ? linkUrl : undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        code?: string;
        ageGatePath?: string;
        magnitude?: number;
        parentBonus?: number;
        orbsCredited?: number;
      };
      if (res.status === 403 && json.code === "age_gate_required") {
        window.location.href =
          json.ageGatePath ?? "/age-gate?callbackUrl=/aftershocks";
        return;
      }
      if (!res.ok) {
        setError(json.error ?? "Could not complete aftershock");
        return;
      }
      setMsg(
        `Done. Parent M now ${json.magnitude?.toFixed(1) ?? "?"} (+${json.parentBonus?.toFixed(2) ?? "0"} / ${data?.maxBonus ?? 0.5})${json.orbsCredited ? ` · +${json.orbsCredited} orbs` : ""}.`,
      );
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  const done = new Set(data?.me?.completedIds ?? []);

  return (
    <div className={styles.wrap}>
      <p className={styles.kicker}>Aftershocks</p>
      <h1 className={styles.title}>Keep the ground moving</h1>
      <p className={styles.sub}>
        When today&apos;s quake hits M4+, up to four small follow-ups open.
        Completions can raise the parent magnitude by at most +
        {data?.maxBonus ?? 0.5}.
      </p>

      {!data?.round ? (
        <>
          <p className={styles.meta}>
            No revealed round yet — come back after Shake Hour.
          </p>
          <p className={styles.meta}>
            Aftershocks unlock when a shake hits M4+. Browse history or cast
            today&apos;s vote while you wait.
          </p>
        </>
      ) : (
        <>
          <p className={styles.meta}>
            {data.round.title ?? `Day ${data.round.dayKey}`} · status{" "}
            {data.round.status} · display M
            {data.round.magnitude?.toFixed(1) ?? "—"}
            {data.shake
              ? ` · base M${data.shake.baseMagnitude.toFixed(1)}`
              : null}
            {` · bonus +${data.parentBonus.toFixed(2)} / ${data.maxBonus}`}
          </p>

          {data.aftershocks.length === 0 ? (
            <p className={styles.meta}>
              No aftershock slots for this shake (need M≥4.0).
            </p>
          ) : (
            data.aftershocks.map((a) => {
              const completed = done.has(a.id);
              const open = a.status === "active" && !completed;
              return (
                <article key={a.id} className={styles.card}>
                  <p className={styles.badge}>
                    {a.status}
                    {completed ? " · done" : null}
                  </p>
                  <h2 className={styles.cardTitle}>
                    {a.task?.title ?? "Aftershock task pending"}
                  </h2>
                  <p className={styles.meta}>
                    {a.task?.summary ??
                      "Task will appear when the slot activates."}
                  </p>
                  <p className={styles.meta}>
                    Opens {new Date(a.scheduledAt).toLocaleString()} · slot bonus{" "}
                    +{a.magnitudeBonus.toFixed(3)}
                  </p>
                  {open ? (
                    <>
                      {a.task?.deepLink ? (
                        <a
                          className={styles.btnGhost}
                          href={a.task.deepLink}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open {a.task.platform}
                        </a>
                      ) : null}
                      <div className={styles.actions}>
                        <label className={styles.label}>
                          Proof
                          <select
                            className={styles.select}
                            value={kind}
                            onChange={(e) =>
                              setKind(e.target.value as "honour" | "link")
                            }
                          >
                            <option value="honour">Honour</option>
                            <option value="link">Link</option>
                          </select>
                        </label>
                        {kind === "link" ? (
                          <label className={styles.label}>
                            URL
                            <input
                              className={styles.input}
                              type="url"
                              value={linkUrl}
                              onChange={(e) => setLinkUrl(e.target.value)}
                              placeholder="https://"
                            />
                          </label>
                        ) : null}
                        <button
                          type="button"
                          className={styles.btn}
                          disabled={!signedIn || busyId === a.id}
                          onClick={() => void complete(a.id)}
                        >
                          I did it
                        </button>
                      </div>
                    </>
                  ) : null}
                </article>
              );
            })
          )}
        </>
      )}

      {msg ? <p className={styles.msg}>{msg}</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.actions}>
        {!signedIn ? (
          <Link
            className={styles.btn}
            href="/sign-in?callbackUrl=/aftershocks"
          >
            Sign in
          </Link>
        ) : null}
        <Link className={styles.btnGhost} href="/reveal">
          Reveal
        </Link>
        <Link className={styles.btnGhost} href="/vote">
          Vote
        </Link>
      </div>

      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/rules">Rules</Link>
      </nav>
    </div>
  );
}
