"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ShareCardButton } from "@/components/ShareCardButton";
import styles from "./relics.module.css";

type Payload = {
  catalog: string[];
  relics: Array<{
    id: string;
    seasonId: string | null;
    slug: string;
    meta: { pendingSelect?: boolean } | null;
  }>;
};

export function RelicsClient() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/relics");
    if (!res.ok) {
      setError("Could not load relics");
      return;
    }
    setData(await res.json());
    setError(null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function select(slug: string) {
    const res = await fetch("/api/relics", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Select failed");
      return;
    }
    void refresh();
  }

  const pending = data?.relics.find((r) => r.meta?.pendingSelect !== false);

  return (
    <div>
      {pending ? (
        <div>
          <p>Choose your relic for this Big Bang:</p>
          <div className={styles.row}>
            {(data?.catalog ?? []).map((slug) => (
              <button
                key={slug}
                className={styles.btn}
                type="button"
                onClick={() => void select(slug)}
              >
                {slug}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <h2>Your relics</h2>
      {data?.relics?.length ? (
        data.relics.map((r) => (
          <div key={r.id} className={styles.row}>
            <span>
              {r.slug}
              {r.seasonId ? ` · season ${r.seasonId.slice(0, 8)}` : ""}
              {r.meta?.pendingSelect ? " · pending" : ""}
            </span>
            {!r.meta?.pendingSelect ? (
              <ShareCardButton kind="relic" slug={r.slug} label="Share" />
            ) : null}
          </div>
        ))
      ) : (
        <p className={styles.muted}>None yet — survive until a Big Bang.</p>
      )}
      {error ? <p className={styles.muted}>{error}</p> : null}
      <nav className={styles.links}>
        <Link href="/big-bang">Mega Shake</Link>
        <Link href="/settings">Settings</Link>
        <Link href="/">Home</Link>
      </nav>
    </div>
  );
}
