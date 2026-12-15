import { CONFIG } from "@stw/shared";
import { RealtimeStatus } from "@/components/RealtimeStatus";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.hero}>
      <div className={styles.atmosphere} aria-hidden />
      <p className={styles.brand}>Shake the World</p>
      <h1 className={styles.headline}>
        Vote together. Shake the real internet. Watch the planet quake.
      </h1>
      <p className={styles.support}>
        Realtime presence and tap fan-out are live. Domains:{" "}
        {CONFIG.domains.web} / {CONFIG.domains.ws}
      </p>
      <div className={styles.cta}>
        <a className={styles.primary} href="/sign-in">
          Sign in
        </a>
        <a className={styles.secondary} href="/shake">
          Shake Hour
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
      <RealtimeStatus />
    </main>
  );
}
