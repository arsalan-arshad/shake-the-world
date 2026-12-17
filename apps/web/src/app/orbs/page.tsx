import { OrbsClient } from "./OrbsClient";
import styles from "./orbs.module.css";

export const metadata = {
  title: "Orbs · Shake the World",
  description: "Attention orbs, login streaks, and daily missions.",
};

export default function OrbsPage() {
  return (
    <main className={styles.wrap}>
      <OrbsClient />
    </main>
  );
}
