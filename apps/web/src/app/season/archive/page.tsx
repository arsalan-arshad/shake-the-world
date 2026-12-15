import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { seasonRollovers, seasons } from "@stw/db";
import { getDb } from "@/lib/db";
import styles from "../season.module.css";

export const dynamic = "force-dynamic";

export default async function SeasonArchivePage() {
  const db = getDb();
  const ended = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "ended"))
    .orderBy(desc(seasons.number));
  const rolls = await db
    .select()
    .from(seasonRollovers)
    .orderBy(desc(seasonRollovers.createdAt));

  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>History</p>
      <h1 className={styles.title}>Season archive</h1>
      <p className={styles.sub}>
        Ended seasons and Big Bang rollovers. Relics stay with players.
      </p>

      <section>
        <h2>Ended seasons</h2>
        {ended.length === 0 ? (
          <p>No archived seasons yet.</p>
        ) : (
          <ul>
            {ended.map((s) => (
              <li key={s.id}>
                {s.name} · #{s.number}
                {s.planetSeed ? ` · seed ${s.planetSeed}` : ""}
                {s.endsAt ? ` · ended ${s.endsAt.toISOString().slice(0, 10)}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Rollovers</h2>
        {rolls.length === 0 ? (
          <p>No rollovers recorded.</p>
        ) : (
          <ul>
            {rolls.map((r) => (
              <li key={r.id}>
                {r.bigBang ? "Big Bang" : "survive"} · M{r.magnitude.toFixed(1)}
                {r.planetSeed ? ` · ${r.planetSeed}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p>
        <Link href="/season">Season</Link> · <Link href="/big-bang">Mega Shake</Link>{" "}
        · <Link href="/">Home</Link>
      </p>
    </main>
  );
}
