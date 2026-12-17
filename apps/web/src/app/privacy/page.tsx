import Link from "next/link";
import styles from "../legal.module.css";

export default function PrivacyPage() {
  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Legal</p>
      <h1 className={styles.title}>Privacy</h1>
      <p className={styles.lead}>
        We collect only what the game needs to run votes, Shake Hour, proofs, and
        seasons. We do not store social-network passwords or scrape private
        feeds.
      </p>

      <h2 className={styles.h2}>What we store</h2>
      <ul className={styles.list}>
        <li>Account basics from Google or email magic link (name, email, image).</li>
        <li>Game profile fields such as handle, city (picked from a list), age-gate confirmation, orbs, Fame, and team.</li>
        <li>Votes, swings, participations, proofs metadata, and optional proof links or storage keys.</li>
        <li>Optional web-push subscription endpoints if you enable notifications.</li>
      </ul>

      <h2 className={styles.h2}>What we do not store</h2>
      <ul className={styles.list}>
        <li>Instagram / TikTok / X login credentials.</li>
        <li>GPS traces — city is a list pick, not continuous location.</li>
      </ul>

      <h2 className={styles.h2}>Deletion</h2>
      <p className={styles.p}>
        You can soft-delete your account with <code>POST /api/me/delete</code>{" "}
        from a signed-in session (also linked from Settings). Proof image
        retention purge may run on a later schedule; ask operators if you need a
        manual purge.
      </p>

      <h2 className={styles.h2}>Analytics &amp; errors</h2>
      <p className={styles.p}>
        When configured, we use PostHog for product analytics (pageviews and
        key game actions such as vote, shake, proof, and sign-in) and Sentry for
        error monitoring. Event payloads avoid emails and names; authenticated
        players may be identified by account id only. You can turn off product
        analytics under Settings → Product analytics.
      </p>

      <h2 className={styles.h2}>Sharing</h2>
      <p className={styles.p}>
        Share cards and public planet views show game results. We do not sell
        personal data. Hosting runs on Railway with Postgres and Redis for this
        deployment.
      </p>

      <nav className={styles.links}>
        <Link href="/rules">Rules</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/settings">Settings</Link>
        <Link href="/">Home</Link>
      </nav>
    </main>
  );
}
