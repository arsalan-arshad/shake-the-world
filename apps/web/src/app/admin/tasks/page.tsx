import Link from "next/link";
import { getDb } from "@/lib/db";
import { tasks } from "@stw/db";
import { desc } from "drizzle-orm";
import { approveTask, createTask, updateTaskChecks } from "./actions";
import styles from "../admin.module.css";

export default async function AdminTasksPage() {
  const db = getDb();
  const rows = await db.select().from(tasks).orderBy(desc(tasks.createdAt)).limit(100);

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Admin</p>
          <h1 className={styles.title}>Task pool</h1>
        </div>
        <Link className={styles.btnGhost} href="/admin">
          ← Dashboard
        </Link>
      </header>

      <section className={styles.tile}>
        <h2>Create task</h2>
        <form className={styles.form} action={createTask}>
          <label className={styles.label}>
            Title
            <input className={styles.input} name="title" required />
          </label>
          <label className={styles.label}>
            Summary
            <textarea className={styles.textarea} name="summary" required />
          </label>
          <label className={styles.label}>
            Platform
            <select className={styles.select} name="platform" defaultValue="instagram">
              <option value="instagram">Instagram</option>
              <option value="tiktok">TikTok</option>
              <option value="x">X</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className={styles.label}>
            Deep link (manual action only)
            <input className={styles.input} name="deep_link" required placeholder="https://..." />
          </label>
          <label className={styles.label}>
            Pool
            <select className={styles.select} name="pool" defaultValue="daily">
              <option value="daily">Daily</option>
              <option value="aftershock">Aftershock</option>
              <option value="dare">Dare</option>
              <option value="mega">Mega</option>
            </select>
          </label>
          <div className={styles.checkRow}>
            <label className={styles.check}>
              <input type="checkbox" name="chk_online_only" /> Online-only / harmless
            </label>
            <label className={styles.check}>
              <input type="checkbox" name="chk_no_physical_harm" /> No physical / health risk
            </label>
            <label className={styles.check}>
              <input type="checkbox" name="chk_no_credentials" /> No credentials / bots / scraping
            </label>
            <label className={styles.check}>
              <input type="checkbox" name="chk_admin_reviewed" /> Admin reviewed
            </label>
            <label className={styles.check}>
              <input type="checkbox" name="approve_now" /> Approve now (requires all four)
            </label>
          </div>
          <button className={styles.btn} type="submit">
            Save task
          </button>
        </form>
      </section>

      <section className={styles.tile}>
        <h2>Existing tasks</h2>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>Checklist</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const checks = [
                t.chkOnlineOnly,
                t.chkNoPhysicalHarm,
                t.chkNoCredentials,
                t.chkAdminReviewed,
              ];
              const ready = checks.every(Boolean);
              return (
                <tr key={t.id}>
                  <td>
                    <strong>{t.title}</strong>
                    <div>{t.platform} · {t.pool}</div>
                  </td>
                  <td>{t.status}</td>
                  <td>
                    <form action={updateTaskChecks}>
                      <input type="hidden" name="id" value={t.id} />
                      <label className={styles.check}>
                        <input type="checkbox" name="chk_online_only" defaultChecked={t.chkOnlineOnly} /> online
                      </label>
                      <label className={styles.check}>
                        <input type="checkbox" name="chk_no_physical_harm" defaultChecked={t.chkNoPhysicalHarm} /> no harm
                      </label>
                      <label className={styles.check}>
                        <input type="checkbox" name="chk_no_credentials" defaultChecked={t.chkNoCredentials} /> no creds
                      </label>
                      <label className={styles.check}>
                        <input type="checkbox" name="chk_admin_reviewed" defaultChecked={t.chkAdminReviewed} /> reviewed
                      </label>
                      <button className={styles.btnGhost} type="submit">
                        Save checks
                      </button>
                    </form>
                  </td>
                  <td>
                    {t.status !== "approved" ? (
                      <form action={approveTask}>
                        <input type="hidden" name="id" value={t.id} />
                        <button className={styles.btn} type="submit" disabled={!ready}>
                          Approve
                        </button>
                      </form>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <p>No tasks yet.</p> : null}
      </section>
    </main>
  );
}
