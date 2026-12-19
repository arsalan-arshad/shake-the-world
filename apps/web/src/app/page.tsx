import Link from "next/link";
import { CONFIG } from "@stw/shared";
import { RealtimeStatus } from "@/components/RealtimeStatus";
import { WorldView } from "@/graphics";
import styles from "./page.module.css";

const PLAY = [
  { href: "/shake", label: "Shake Hour" },
  { href: "/reveal", label: "Reveal" },
  { href: "/history", label: "History" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/season", label: "Season" },
  { href: "/spotlight", label: "Spotlight" },
] as const;

const MORE = [
  { href: "/aftershocks", label: "Aftershocks" },
  { href: "/profile", label: "Profile" },
  { href: "/orbs", label: "Orbs" },
  { href: "/friends", label: "Friends" },
  { href: "/propose", label: "Propose" },
  { href: "/raid", label: "Unfollow Raid" },
  { href: "/boss", label: "Algorithm" },
  { href: "/inventory", label: "Inventory" },
  { href: "/big-bang", label: "Mega Shake" },
  { href: "/relics", label: "Relics" },
  { href: "/settings", label: "Settings" },
] as const;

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
        </div>
        <nav className={styles.playNav} aria-label="Play">
          {PLAY.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <details className={styles.more}>
          <summary>More</summary>
          <nav className={styles.moreNav} aria-label="More pages">
            {MORE.map((item) => (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ))}
          </nav>
        </details>
        <nav className={styles.legal} aria-label="Legal">
          <Link href="/rules">Rules</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
      </div>
      <div className={styles.realtime}>
        <RealtimeStatus />
      </div>
    </main>
  );
}
