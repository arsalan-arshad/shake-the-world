import Link from "next/link";
import styles from "../legal.module.css";

export default function RulesPage() {
  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Safety</p>
      <h1 className={styles.title}>Rules</h1>
      <p className={styles.lead}>
        Shake the World is a daily global vote and manual social challenge. Play
        fair, stay online-only, and never automate another person&apos;s account.
      </p>

      <h2 className={styles.h2}>Hard rules</h2>
      <ul className={styles.list}>
        <li>Manual actions only — no bots, scripts, credential sharing, or API scraping of player social accounts.</li>
        <li>Tasks must be harmless and online-only; no physical actions and no targeting private people.</li>
        <li>Players must be 13 or older and accept these rules at sign-up.</li>
        <li>Votes, magnitude, Fame, and results are server-authoritative.</li>
        <li>Unfollow Raid targets are admin-approved public accounts only; Passive play is always allowed.</li>
      </ul>

      <h2 className={styles.h2}>Task checklist</h2>
      <p className={styles.p}>
        Every curated task is approved only when all four flags are true and an
        admin signed off: online-only, no physical harm, no credentials, admin
        reviewed.
      </p>

      <h2 className={styles.h2}>Conduct</h2>
      <ul className={styles.list}>
        <li>No harassment, hate, or pile-ons beyond the approved task text.</li>
        <li>Proof must be yours; fake or stolen proof can be discarded.</li>
        <li>Orbs are never sold for real money.</li>
      </ul>

      <nav className={styles.links}>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/vote">Vote</Link>
        <Link href="/">Home</Link>
      </nav>
    </main>
  );
}
