import { BossClient } from "./BossClient";
import styles from "./boss.module.css";

export const dynamic = "force-dynamic";

export default function BossPage() {
  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Weekly threat</p>
      <h1 className={styles.title}>The Algorithm</h1>
      <p className={styles.sub}>
        Shakes chip its HP. If it escapes the week, slop zones tax orb earnings.
        World Dares can repaint the planet for a day.
      </p>
      <BossClient />
    </main>
  );
}
