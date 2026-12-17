import Link from "next/link";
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
          <Link className={styles.primary} href="/vote">
            Today&apos;s Vote
          </Link>
          <Link className={styles.secondary} href="/sign-in">
            Sign in
          </Link>
          <Link className={styles.secondary} href="/shake">
            Shake Hour
          </Link>
          <Link className={styles.secondary} href="/reveal">
            Reveal
          </Link>
          <Link className={styles.secondary} href="/history">
            History
          </Link>
          <Link className={styles.secondary} href="/leaderboards">
            Leaderboards
          </Link>
          <Link className={styles.secondary} href="/aftershocks">
            Aftershocks
          </Link>
          <Link className={styles.secondary} href="/spotlight">
            Spotlight
          </Link>
          <Link className={styles.secondary} href="/season">
            Season
          </Link>
          <Link className={styles.secondary} href="/profile">
            Profile
          </Link>
          <Link className={styles.secondary} href="/orbs">
            Orbs
          </Link>
          <Link className={styles.secondary} href="/friends">
            Friends
          </Link>
          <Link className={styles.secondary} href="/propose">
            Propose
          </Link>
          <Link className={styles.secondary} href="/raid">
            Unfollow Raid
          </Link>
          <Link className={styles.secondary} href="/boss">
            Algorithm
          </Link>
          <Link className={styles.secondary} href="/inventory">
            Inventory
          </Link>
          <Link className={styles.secondary} href="/big-bang">
            Mega Shake
          </Link>
          <Link className={styles.secondary} href="/relics">
            Relics
          </Link>
          <Link className={styles.secondary} href="/settings">
            Settings
          </Link>
          <Link className={styles.secondary} href="/rules">
            Rules
          </Link>
          <Link className={styles.secondary} href="/terms">
            Terms
          </Link>
          <Link className={styles.secondary} href="/privacy">
            Privacy
          </Link>
          <Link className={styles.secondary} href="/admin">
            Admin
          </Link>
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
