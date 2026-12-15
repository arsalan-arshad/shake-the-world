import { BigBangClient } from "./BigBangClient";
import styles from "./big-bang.module.css";

export const dynamic = "force-dynamic";

export default function BigBangPage() {
  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Season finale</p>
      <h1 className={styles.title}>Mega Shake</h1>
      <p className={styles.sub}>
        Day 28. Stress bonus B stacks with overtime. Hit M9.0+ and the planet
        Big Bangs into a new season — or it survives and you try again.
      </p>
      <BigBangClient />
    </main>
  );
}
