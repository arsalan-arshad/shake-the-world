import Link from "next/link";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { featureFlags, tasks } from "@stw/db";
import { count, eq } from "drizzle-orm";
import { toggleFeatureFlag } from "./flags/actions";
import styles from "./admin.module.css";

export default async function AdminHomePage() {
  const session = await auth();
  const db = getDb();

  const [taskStats] = await db
    .select({ total: count() })
    .from(tasks);
  const [approvedStats] = await db
    .select({ total: count() })
    .from(tasks)
    .where(eq(tasks.status, "approved"));
  const flags = await db.select().from(featureFlags).orderBy(featureFlags.key);

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Admin</p>
          <h1 className={styles.title}>Shake the World</h1>
        </div>
        <p className={styles.who}>
          {session?.user?.email} · {session?.user?.role}
        </p>
      </header>

      <section className={styles.grid}>
        <Link className={styles.tile} href="/admin/tasks">
          <h2>Tasks</h2>
          <p>
            {approvedStats?.total ?? 0} approved / {taskStats?.total ?? 0} total
          </p>
        </Link>
        <Link className={styles.tile} href="/admin/targets">
          <h2>Real-world targets</h2>
          <p>Unfollow Raid approvals, snapshots, kill switch</p>
        </Link>
        <Link className={styles.tile} href="/admin/moderation">
          <h2>Moderation</h2>
          <p>Spot-checks, reports, proposals, banned keywords</p>
        </Link>
        <div className={styles.tile}>
          <h2>Feature flags</h2>
          <p className={styles.who}>
            Kill switches: raids, heist, fan wall, uploads, push
          </p>
          <ul className={styles.list}>
            {flags.map((f) => (
              <li key={f.key}>
                <form action={toggleFeatureFlag}>
                  <input type="hidden" name="key" value={f.key} />
                  {f.enabled ? null : (
                    <input type="hidden" name="enabled" value="on" />
                  )}
                  <code>{f.key}</code> — {f.enabled ? "on" : "off"}{" "}
                  <button type="submit">
                    {f.enabled ? "Turn off" : "Turn on"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
