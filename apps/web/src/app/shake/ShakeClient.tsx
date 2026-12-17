"use client";

import { useCallback, useEffect, useState } from "react";
import { AnalyticsEvents, track } from "@/lib/analytics";
import { prepareScreenshot } from "@/lib/image-prep";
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
    track(AnalyticsEvents.shake, {
      round_id: roundId,
      late_join: Boolean(json.lateJoin),
    });
    setMsg(json.lateJoin ? "Marked (late join — half trust on proof)" : "Marked — I did it");
    await refresh(roundId);
  }

  async function uploadScreenshot(file: File): Promise<{
    storageKey: string;
    sha256: string;
    phash: string;
  }> {
    const prepared = await prepareScreenshot(file);
    const presignRes = await fetch("/api/proofs/presign", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contentType: prepared.contentType,
        byteSize: prepared.blob.size,
        sha256: prepared.sha256,
      }),
    });
    const presign = await presignRes.json();
    if (!presignRes.ok) {
      throw new Error(presign.error ?? "Presign failed");
    }

    const put = await fetch(presign.uploadUrl as string, {
      method: "PUT",
      headers: {
        "Content-Type": prepared.contentType,
        ...(presign.headers as Record<string, string> | undefined),
      },
      body: prepared.blob,
    });
    if (!put.ok) {
      throw new Error(`Upload failed (${put.status})`);
    }

    return {
      storageKey: presign.storageKey as string,
      sha256: prepared.sha256,
      phash: prepared.phash,
    };
  }

  async function onSubmitProof(file?: File | null) {
    if (!roundId) return;
    setBusy(true);
    setMsg(null);
    setError(null);

    try {
      const body: Record<string, string> = { kind };
      if (kind === "link") body.linkUrl = linkUrl;
      if (kind === "screenshot") {
        if (!file || file.size === 0) {
          throw new Error("Choose a screenshot image");
        }
        setMsg("Resizing + uploading screenshot…");
        const uploaded = await uploadScreenshot(file);
        body.sha256 = uploaded.sha256;
        body.phash = uploaded.phash;
        body.storageKey = uploaded.storageKey;
      }

      const res = await fetch(`/api/rounds/${roundId}/proof`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Proof failed");
      }
      track(AnalyticsEvents.proof, {
        round_id: roundId,
        kind,
        late: Boolean(json.proof?.late),
      });
      setMsg(
        `Proof accepted · trust ${json.proof.trustWeight}${json.proof.late ? " (late)" : ""}`,
      );
      await refresh(roundId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Proof failed");
    } finally {
      setBusy(false);
    }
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
              Screenshot (resized ≤1280, EXIF stripped, private S3 upload)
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
