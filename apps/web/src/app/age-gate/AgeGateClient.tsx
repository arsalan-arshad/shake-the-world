"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "./age-gate.module.css";

export function AgeGateClient({ callbackUrl }: { callbackUrl: string }) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!checked) {
      setError("Confirm you are 13 or older to continue.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/me/age-gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not save confirmation");
        return;
      }
      // Full navigation so the next auth() call reloads ageGateOk from DB.
      // Incomplete profiles go through onboarding (handle + city) next.
      const next = callbackUrl || "/vote";
      window.location.assign(
        `/onboarding?callbackUrl=${encodeURIComponent(next)}`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Age gate</p>
      <h1 className={styles.title}>13+ only</h1>
      <p className={styles.sub}>
        Shake the World is for players aged 13 and up. Confirm once — we store
        it on your account. Read the{" "}
        <Link href="/rules">Rules</Link>, <Link href="/terms">Terms</Link>, and{" "}
        <Link href="/privacy">Privacy</Link> pages.
      </p>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
        />
        <span>I confirm I am 13 years of age or older.</span>
      </label>
      <button
        type="button"
        className={styles.btn}
        disabled={busy}
        onClick={() => void submit()}
      >
        Continue
      </button>
      {error ? <p className={styles.error}>{error}</p> : null}
      <nav className={styles.links}>
        <Link href="/sign-in">Sign in</Link>
        <Link href="/">Home</Link>
      </nav>
    </main>
  );
}
