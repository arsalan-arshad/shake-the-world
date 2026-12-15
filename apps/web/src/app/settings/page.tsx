import { SettingsClient } from "./SettingsClient";
import styles from "./settings.module.css";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Preferences</p>
      <h1 className={styles.title}>Settings</h1>
      <p className={styles.sub}>
        Lite mode, motion, share-card privacy, and install hints. API traffic is
        never cached by the PWA.
      </p>
      <SettingsClient />
    </main>
  );
}
