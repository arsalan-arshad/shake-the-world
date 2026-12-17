"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./profile.module.css";

type City = { id: string; name: string; slug: string; countryCode?: string };

type Me = {
  id: string;
  handle: string | null;
  name: string | null;
  cityId: string | null;
  city: { id: string; name: string; slug: string } | null;
  fame: number;
  orbBalance: number;
  team: string | null;
  isGhost: boolean;
  complete: boolean;
};

export function ProfileClient({
  mode,
  callbackUrl,
}: {
  mode: "profile" | "onboarding";
  callbackUrl?: string;
}) {
  const [me, setMe] = useState<Me | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [cityId, setCityId] = useState("");
  const [rulesOk, setRulesOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [pRes, cRes] = await Promise.all([
      fetch("/api/me/profile"),
      fetch("/api/cities"),
    ]);
    if (pRes.ok) {
      const json = (await pRes.json()) as { me: Me };
      setMe(json.me);
      setHandle(json.me.handle ?? "");
      setName(json.me.name ?? "");
      setCityId(json.me.cityId ?? "");
    } else if (pRes.status === 401) {
      window.location.assign(
        `/sign-in?callbackUrl=${encodeURIComponent(
          mode === "onboarding" ? "/onboarding" : "/profile",
        )}`,
      );
      return;
    }
    if (cRes.ok) {
      const json = (await cRes.json()) as { cities: City[] };
      setCities(json.cities);
    }
  }, [mode]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function save() {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      if (mode === "onboarding" && !rulesOk) {
        setError("Accept the Rules to finish onboarding.");
        return;
      }
      const res = await fetch("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: handle.trim() || undefined,
          name: name.trim() || null,
          cityId: cityId || null,
          rulesAccepted: mode === "onboarding" ? rulesOk : undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        me?: { complete?: boolean };
      };
      if (!res.ok) {
        setError(json.error ?? "Could not save profile");
        return;
      }
      if (mode === "onboarding" && json.me?.complete) {
        window.location.assign(callbackUrl || "/vote");
        return;
      }
      setMsg("Profile saved.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <p className={styles.kicker}>
        {mode === "onboarding" ? "Onboarding" : "Identity"}
      </p>
      <h1 className={styles.title}>
        {mode === "onboarding" ? "Pick your city" : "Profile"}
      </h1>
      <p className={styles.sub}>
        {mode === "onboarding"
          ? "Choose a handle and a home city from the list (no GPS). Confirm you accept the Rules."
          : "Handle, display name, Fame, orbs, and home city. Ghosts can still shake — revive via Friends."}
      </p>

      {me ? (
        <div className={styles.stats}>
          <div className={styles.stat}>
            <strong>{me.fame}</strong>
            <span className={styles.meta}>Fame</span>
          </div>
          <div className={styles.stat}>
            <strong>{me.orbBalance}</strong>
            <span className={styles.meta}>Orbs</span>
          </div>
          <div className={styles.stat}>
            <strong>{me.isGhost ? "Ghost" : me.team ?? "—"}</strong>
            <span className={styles.meta}>Status</span>
          </div>
        </div>
      ) : (
        <p className={styles.meta}>Loading…</p>
      )}

      <div className={styles.form}>
        <label className={styles.label}>
          Handle
          <input
            className={styles.input}
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="karachi_quake"
            autoComplete="username"
            maxLength={24}
          />
        </label>
        <label className={styles.label}>
          Display name
          <input
            className={styles.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Optional"
            maxLength={64}
          />
        </label>
        <label className={styles.label}>
          City
          <select
            className={styles.select}
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
          >
            <option value="">Select a city</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.countryCode ? ` (${c.countryCode})` : ""}
              </option>
            ))}
          </select>
        </label>
        {mode === "onboarding" ? (
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={rulesOk}
              onChange={(e) => setRulesOk(e.target.checked)}
            />
            <span>
              I accept the <Link href="/rules">Rules</Link>,{" "}
              <Link href="/terms">Terms</Link>, and{" "}
              <Link href="/privacy">Privacy</Link>.
            </span>
          </label>
        ) : null}
        <button
          type="button"
          className={styles.btn}
          disabled={busy}
          onClick={() => void save()}
        >
          {mode === "onboarding" ? "Finish onboarding" : "Save profile"}
        </button>
        {error ? <p className={styles.error}>{error}</p> : null}
        {msg ? <p className={styles.msg}>{msg}</p> : null}
      </div>

      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/orbs">Orbs &amp; streaks</Link>
        <Link href="/vote">Vote</Link>
        <Link href="/friends">Friends</Link>
        <Link href="/relics">Relics</Link>
        <Link href="/settings">Settings</Link>
      </nav>
    </div>
  );
}
