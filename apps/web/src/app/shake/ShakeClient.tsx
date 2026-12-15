"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "./shake.module.css";

type ShakePayload = {
  serverTime: number;
  round: {
    id: string;
    dayKey: string;
    status: string;
    shakeStartsAt: string | null;
  };
  task: {
    id: string;
    title: string;
    summary: string;
    platform: string;
    deepLink: string | null;
  } | null;
  stats: {
    cityCounts: { cityId: string; count: number }[];
    proofCount: number;
    trustSum: number;
  };
  me: {
    proof: {
      id: string;
      kind: string;
      trustWeight: number;
      late: boolean;
      spotCheckStatus: string | null;
    } | null;
  };
  realWorld: {
    enabled: boolean;
    team: string | null;
    instruction: string | null;
    targetHandle: string | null;
    publicUrl: string | null;
    disclaimer: string;
  } | null;
};

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Tiny average-hash stand-in (not a full pHash) — enough for Phase 5 dupe wiring. */
async function roughPhash(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 8;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "0000000000000000";
  ctx.drawImage(bitmap, 0, 0, 8, 8);
  const data = ctx.getImageData(0, 0, 8, 8).data;
  const grays: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    grays.push((data[i]! + data[i + 1]! + data[i + 2]!) / 3);
  }
  const avg = grays.reduce((a, b) => a + b, 0) / grays.length;
  let bits = "";
  for (const g of grays) bits += g >= avg ? "1" : "0";
  // pack 64 bits → 16 hex
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

export function ShakeClient({
  initialRoundId,
  userEmail,
}: {
  initialRoundId: string | null;
  userEmail: string | null;
}) {
  const [roundId, setRoundId] = useState(initialRoundId);
  const [data, setData] = useState<ShakePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [kind, setKind] = useState<"screenshot" | "link" | "honour">("honour");
  const [linkUrl, setLinkUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async (id: string) => {
    const res = await fetch(`/api/rounds/${id}/shake`);
    if (!res.ok) {
      setError("Could not load shake state");
      return;
    }
    setData((await res.json()) as ShakePayload);
    setError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      let id = roundId;
      if (!id) {
        const cur = await fetch("/api/rounds/current");
        const json = await cur.json();
        id = json.round?.id ?? null;
        if (!cancelled) setRoundId(id);
      }
      if (id && !cancelled) await refresh(id);
    }
    void boot();
    const t = setInterval(() => {
      if (roundId) void refresh(roundId);
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [roundId, refresh]);

  async function onDidIt() {
    if (!roundId) return;
    setBusy(true);
    setMsg(null);
    setError(null);
    const res = await fetch(`/api/rounds/${roundId}/did-it`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(json.error ?? "Failed");
      return;
    }
    setMsg(json.lateJoin ? "Marked (late join — half trust on proof)" : "Marked — I did it");
    await refresh(roundId);
  }

  async function onSubmitProof(file?: File | null) {
    if (!roundId) return;
    setBusy(true);
    setMsg(null);
    setError(null);

    const body: Record<string, string> = { kind };
    if (kind === "link") body.linkUrl = linkUrl;
    if (kind === "screenshot" && file) {
      body.sha256 = await sha256Hex(file);
      body.phash = await roughPhash(file);
      // storageKey deferred until S3 uploads (feature flag)
    }

    const res = await fetch(`/api/rounds/${roundId}/proof`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(json.error ?? "Proof failed");
      return;
    }
    setMsg(
      `Proof accepted · trust ${json.proof.trustWeight}${json.proof.late ? " (late)" : ""}`,
    );
    await refresh(roundId);
  }

  if (!roundId) {
    return (
      <div className={styles.card}>
        <p className={styles.meta}>No active round yet. Worker will create one.</p>
      </div>
    );
  }

  const open =
    data?.round.status === "shake" || data?.round.status === "proof";

  return (
    <div className={styles.card}>
      <p className={styles.meta}>
        {userEmail} · day {data?.round.dayKey ?? "…"} · status{" "}
        <strong>{data?.round.status ?? "…"}</strong>
      </p>

      {data?.task ? (
        <>
          <h2 style={{ margin: 0 }}>{data.task.title}</h2>
          <p className={styles.meta}>{data.task.summary}</p>
          <p className={styles.meta}>Platform: {data.task.platform}</p>
          {data.realWorld?.instruction ? (
            <p className={styles.msg}>{data.realWorld.instruction}</p>
          ) : null}
          {data.realWorld?.disclaimer ? (
            <p className={styles.meta}>{data.realWorld.disclaimer}</p>
          ) : null}
          {data.realWorld?.publicUrl ? (
            <a
              className={styles.btnGhost}
              href={data.realWorld.publicUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open public profile (manual)
            </a>
          ) : null}
          {data.task.deepLink ? (
            <a className={styles.btnGhost} href={data.task.deepLink} target="_blank" rel="noreferrer">
              Open deep link (manual)
            </a>
          ) : (
            <p className={styles.meta}>Deep link unlocks during Shake / Proof.</p>
          )}
        </>
      ) : (
        <p className={styles.meta}>Winner not locked yet (wait for countdown).</p>
      )}

      <p className={styles.meta}>
        Proofs {data?.stats.proofCount ?? 0} · trust sum{" "}
        {data?.stats.trustSum?.toFixed?.(2) ?? data?.stats.trustSum ?? 0}
      </p>
      {data?.stats.cityCounts?.length ? (
        <ul className={styles.stats}>
          {data.stats.cityCounts.map((c) => (
            <li key={c.cityId}>
              city {c.cityId.slice(0, 8)}… — {c.count}
            </li>
          ))}
        </ul>
      ) : null}

      <div className={styles.actions}>
        <button className={styles.btn} type="button" disabled={!open || busy} onClick={() => void onDidIt()}>
          I did it
        </button>
      </div>

      {data?.me.proof ? (
        <p className={styles.msg}>
          Proof on file: {data.me.proof.kind} · weight {data.me.proof.trustWeight}
          {data.me.proof.spotCheckStatus === "queued" ? " · spot-check queued" : ""}
        </p>
      ) : (
        <form
          className={styles.card}
          style={{ padding: 0, border: "none", background: "transparent" }}
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const file = fd.get("screenshot") as File | null;
            void onSubmitProof(file);
          }}
        >
          <label className={styles.label}>
            Proof kind
            <select
              className={styles.select}
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
              disabled={!open || busy}
            >
              <option value="honour">Honour</option>
              <option value="link">Link</option>
              <option value="screenshot">Screenshot</option>
            </select>
          </label>
          {kind === "link" ? (
            <label className={styles.label}>
              Public link
              <input
                className={styles.input}
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://…"
                disabled={!open || busy}
              />
            </label>
          ) : null}
          {kind === "screenshot" ? (
            <label className={styles.label}>
              Screenshot (hashed in-browser; no upload store yet)
              <input className={styles.input} type="file" name="screenshot" accept="image/*" disabled={!open || busy} />
            </label>
          ) : null}
          <button className={styles.btn} type="submit" disabled={!open || busy}>
            Submit proof
          </button>
        </form>
      )}

      {msg ? <p className={styles.msg}>{msg}</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}
