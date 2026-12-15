import Link from "next/link";
import styles from "./offline.module.css";

export const dynamic = "force-static";

export default function OfflinePage() {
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
