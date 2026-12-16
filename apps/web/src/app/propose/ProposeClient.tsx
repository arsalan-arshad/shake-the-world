"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "../shake/shake.module.css";

type Proposal = {
  id: string;
  title: string;
  status: string;
  flaggedKeyword: string | null;
  createdAt: string;
};

export function ProposeClient() {
  const [list, setList] = useState<Proposal[]>([]);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [platform, setPlatform] = useState<"instagram" | "tiktok" | "x" | "other">(
    "other",
  );
  const [deepLink, setDeepLink] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/proposals");
    if (!res.ok) return;
    const body = await res.json();
    setList(body.proposals ?? []);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMsg(null);
    const res = await fetch("/api/proposals", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, summary, platform, deepLink }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Submit failed");
      return;
    }
    setMsg(
      body.proposal?.flaggedKeyword
        ? `Submitted (flagged: ${body.proposal.flaggedKeyword})`
        : "Submitted for review",
    );
    setTitle("");
    setSummary("");
    setDeepLink("");
    void refresh();
  }

  return (
    <div className={styles.card}>
      <form className={styles.card} style={{ background: "transparent", border: "none", padding: 0 }} onSubmit={(e) => void submit(e)}>
        <label className={styles.label}>
          Title
          <input
            className={styles.input}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            disabled={busy}
          />
        </label>
        <label className={styles.label}>
          Summary
          <textarea
            className={styles.input}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            required
            rows={3}
            disabled={busy}
          />
        </label>
        <label className={styles.label}>
          Platform
          <select
            className={styles.select}
            value={platform}
            onChange={(e) => setPlatform(e.target.value as typeof platform)}
            disabled={busy}
          >
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="x">X</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className={styles.label}>
          Deep link
          <input
            className={styles.input}
            value={deepLink}
            onChange={(e) => setDeepLink(e.target.value)}
            placeholder="https://…"
            required
            disabled={busy}
          />
        </label>
        <button className={styles.btn} type="submit" disabled={busy}>
          Submit proposal
        </button>
      </form>

      <h2 style={{ margin: "1rem 0 0.5rem" }}>Your proposals</h2>
      <ul className={styles.stats}>
        {list.map((p) => (
          <li key={p.id}>
            {p.title} — {p.status}
            {p.flaggedKeyword ? ` · flagged:${p.flaggedKeyword}` : ""}
          </li>
        ))}
      </ul>

      {msg ? <p className={styles.msg}>{msg}</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}
