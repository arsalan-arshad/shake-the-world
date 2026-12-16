import Link from "next/link";
import styles from "../legal.module.css";

export default function TermsPage() {
  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Legal</p>
      <h1 className={styles.title}>Terms</h1>
      <p className={styles.lead}>
        By using Shake the World you agree to play under these terms. The game is
        provided as open-source software under the MIT license; your use of the
        live service is still subject to the rules below.
      </p>

      <h2 className={styles.h2}>Eligibility</h2>
      <p className={styles.p}>
        You must be at least 13 years old. You confirm this at sign-up. If you
        cannot confirm, you may not use play features.
      </p>

      <h2 className={styles.h2}>Accounts</h2>
      <p className={styles.p}>
        Sign-in uses Google or email magic link via Auth.js. We never ask for
        Instagram, TikTok, or X passwords. You are responsible for activity on
        your account.
      </p>

      <h2 className={styles.h2}>Gameplay</h2>
      <ul className={styles.list}>
        <li>Daily votes, swings, Shake Hour, proofs, aftershocks, raids, and seasons follow server rules and CONFIG numbers.</li>
        <li>We may reject proofs, reset abuse, or ban accounts that break the Rules.</li>
        <li>Feature flags and kill switches may disable real-world raids or other modes instantly.</li>
      </ul>

      <h2 className={styles.h2}>No warranties</h2>
      <p className={styles.p}>
        The service is provided as-is. Platforms may change their own rules;
        tasks can be retired when needed. Magnitude and Fame are game scores, not
        financial instruments.
      </p>

      <h2 className={styles.h2}>Contact</h2>
      <p className={styles.p}>
        For takedown or safety reports, contact the operators via the project
        GitHub repository for this deployment.
      </p>

      <nav className={styles.links}>
        <Link href="/rules">Rules</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/">Home</Link>
      </nav>
    </main>
  );
}
