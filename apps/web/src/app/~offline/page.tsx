import Link from "next/link";
import styles from "../offline/offline.module.css";

export const dynamic = "force-static";

/** Serwist convention alias for the offline fallback document. */
export default function TildeOfflinePage() {
  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Offline</p>
      <h1 className={styles.title}>Planet on hold</h1>
      <p className={styles.sub}>
        You&apos;re offline. API and live sockets are never cached — reconnect to
        vote, shake, and reveal.
      </p>
      <Link className={styles.link} href="/">
        Try home
      </Link>
    </main>
  );
}
