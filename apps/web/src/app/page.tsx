import { CONFIG } from "@stw/shared";
import { RealtimeStatus } from "@/components/RealtimeStatus";
import { WorldView } from "@/graphics";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.world}>
      <div className={styles.planetLayer}>
        <WorldView />
      </div>
      <div className={styles.scrim} aria-hidden />
      <div className={styles.copy}>
        <p className={styles.brand}>Shake the World</p>
        <h1 className={styles.headline}>
          Vote together. Shake the real internet. Watch the planet quake.
        </h1>
        <p className={styles.support}>
          City lights on a procedural planet. Realtime presence is live. Domains:{" "}
          {CONFIG.domains.web} / {CONFIG.domains.ws}
        </p>
        <div className={styles.cta}>
          <a className={styles.primary} href="/vote">
            Today&apos;s Vote
          </a>
          <a className={styles.secondary} href="/sign-in">
            Sign in
          </a>
          <a className={styles.secondary} href="/shake">
            Shake Hour
          </a>
          <a className={styles.secondary} href="/reveal">
            Reveal
          </a>
          <a className={styles.secondary} href="/history">
            History
          </a>
          <a className={styles.secondary} href="/leaderboards">
            Leaderboards
          </a>
          <a className={styles.secondary} href="/aftershocks">
            Aftershocks
          </a>
          <a className={styles.secondary} href="/spotlight">
            Spotlight
          </a>
          <a className={styles.secondary} href="/season">
            Season
          </a>
          <a className={styles.secondary} href="/profile">
            Profile
          </a>
          <a className={styles.secondary} href="/friends">
            Friends
          </a>
          <a className={styles.secondary} href="/propose">
            Propose
          </a>
          <a className={styles.secondary} href="/raid">
            Unfollow Raid
          </a>
          <a className={styles.secondary} href="/boss">
            Algorithm
          </a>
          <a className={styles.secondary} href="/inventory">
            Inventory
          </a>
          <a className={styles.secondary} href="/big-bang">
            Mega Shake
          </a>
          <a className={styles.secondary} href="/relics">
            Relics
          </a>
          <a className={styles.secondary} href="/settings">
            Settings
          </a>
          <a className={styles.secondary} href="/rules">
            Rules
          </a>
          <a className={styles.secondary} href="/terms">
            Terms
          </a>
          <a className={styles.secondary} href="/privacy">
            Privacy
          </a>
          <a className={styles.secondary} href="/admin">
            Admin
          </a>
          <a
            className={styles.secondary}
            href="https://github.com/arsalan-arshad/shake-the-world"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </div>
      </div>
      <div className={styles.realtime}>
        <RealtimeStatus />
      </div>
    </main>
  );
}
