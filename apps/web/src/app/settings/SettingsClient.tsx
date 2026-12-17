"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type StwSettings,
} from "@/lib/settings";
import { disableWebPush, enableWebPush } from "@/lib/push-client";
import { useGraphicsStore } from "@/graphics/store";
import type { QualityTier } from "@/graphics/quality";
import styles from "./settings.module.css";

const TIERS: QualityTier[] = ["high", "mid", "low"];

export function SettingsClient() {
  const [s, setS] = useState<StwSettings>(DEFAULT_SETTINGS);
  const [pushMsg, setPushMsg] = useState<string | null>(null);
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);
  const quality = useGraphicsStore((st) => st.quality);
  const setQuality = useGraphicsStore((st) => st.setQuality);
  const setMode = useGraphicsStore((st) => st.setMode);

  useEffect(() => {
    const loaded = loadSettings();
    setS(loaded);
    if (loaded.forceLite) setMode("lite");
  }, [setMode]);

  function update(patch: Partial<StwSettings>) {
    const next = saveSettings(patch);
    setS(next);
    if (patch.forceLite != null) {
      setMode(patch.forceLite ? "lite" : "auto");
    }
  }

  async function onNotifications(checked: boolean) {
    if (checked) {
      const result = await enableWebPush();
      if (!result.ok) {
        setPushMsg(
          result.error === "denied"
            ? "Notification permission denied."
            : result.error === "vapid_unconfigured"
              ? "Push not configured on this host yet."
              : `Push failed (${result.error}). Sign in and try again.`,
        );
        update({ notifications: false });
        return;
      }
      setPushMsg("Push enabled for Shake Hour, reveal, raids, and ghost warnings.");
      update({ notifications: true });
    } else {
      await disableWebPush();
      setPushMsg("Push disabled.");
      update({ notifications: false });
    }
  }

  function clearLocal() {
    localStorage.removeItem("stw:settings");
    setS(DEFAULT_SETTINGS);
    setMode("auto");
  }

  async function deleteAccount() {
    if (
      !confirm(
        "Soft-delete your account? Sessions end now; hard purge comes later.",
      )
    ) {
      return;
    }
    const res = await fetch("/api/me/delete", { method: "POST" });
    if (!res.ok) {
      setDeleteMsg("Could not delete — sign in first.");
      return;
    }
    setDeleteMsg("Account soft-deleted. Local settings cleared.");
    clearLocal();
    window.location.href = "/";
  }

  return (
    <div>
      <label className={styles.row}>
        <span>Sound</span>
        <input
          type="checkbox"
          checked={s.sound}
          onChange={(e) => update({ sound: e.target.checked })}
        />
      </label>
      <label className={styles.row}>
        <span>Motion</span>
        <input
          type="checkbox"
          checked={s.motion}
          onChange={(e) => update({ motion: e.target.checked })}
        />
      </label>
      <label className={styles.row}>
        <span>Force Lite 2D</span>
        <input
          type="checkbox"
          checked={s.forceLite}
          onChange={(e) => update({ forceLite: e.target.checked })}
        />
      </label>
      <label className={styles.row}>
        <span>Private share cards (include handle)</span>
        <input
          type="checkbox"
          checked={s.sharePrivate}
          onChange={(e) => update({ sharePrivate: e.target.checked })}
        />
      </label>
      <label className={styles.row}>
        <span>Web Push notifications</span>
        <input
          type="checkbox"
          checked={s.notifications}
          onChange={(e) => void onNotifications(e.target.checked)}
        />
      </label>
      <label className={styles.row}>
        <span>Product analytics</span>
        <input
          type="checkbox"
          checked={s.analytics}
          onChange={(e) => update({ analytics: e.target.checked })}
        />
      </label>
      {pushMsg ? <p className={styles.muted}>{pushMsg}</p> : null}

      <div className={styles.row}>
        <span>Quality tier</span>
        <span style={{ display: "flex", gap: "0.35rem" }}>
          {TIERS.map((tier) => (
            <button
              key={tier}
              type="button"
              aria-pressed={quality === tier}
              onClick={() => {
                setQuality(tier);
                if (!s.forceLite) setMode("webgl");
              }}
            >
              {tier}
            </button>
          ))}
        </span>
      </div>

      <p className={styles.muted}>
        Share cards default to public (no handle). API and WebSocket traffic are
        never cached by the PWA. Product analytics (when configured) uses your
        account id only — no emails in event payloads. See{" "}
        <Link href="/privacy">Privacy</Link>.
      </p>

      <button className={styles.danger} type="button" onClick={clearLocal}>
        Clear local settings
      </button>
      <button className={styles.danger} type="button" onClick={() => void deleteAccount()}>
        Soft-delete my account
      </button>
      {deleteMsg ? <p className={styles.muted}>{deleteMsg}</p> : null}

      <nav className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/reveal">Reveal</Link>
        <Link href="/offline">Offline page</Link>
      </nav>
    </div>
  );
}
