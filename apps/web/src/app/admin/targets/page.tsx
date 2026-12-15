import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  featureFlags,
  raidRounds,
  raids,
  realWorldTargets,
} from "@stw/db";
import { CONFIG } from "@stw/shared";
import { getDb } from "@/lib/db";
import styles from "../admin.module.css";
import {
  approveTarget,
  createTarget,
  recordSnapshot,
  setCounterTarget,
  setTrendTier,
  startCooldown,
  takedownTarget,
  toggleRealWorldFlag,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminTargetsPage() {
  const db = getDb();
  const targets = await db
    .select()
    .from(realWorldTargets)
    .orderBy(desc(realWorldTargets.createdAt));
  const [flag] = await db
    .select()
    .from(featureFlags)
    .where(eq(featureFlags.key, "raids.real_world"))
    .limit(1);
  const openRaids = await db
    .select({
      raidRound: raidRounds,
      raid: raids,
    })
    .from(raidRounds)
    .innerJoin(raids, eq(raidRounds.raidId, raids.id))
    .where(eq(raids.kind, "real_world"))
    .orderBy(desc(raidRounds.createdAt))
    .limit(8);

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Admin</p>
          <h1 className={styles.title}>Real-world targets</h1>
          <p className={styles.who}>
            Celeb/brand only · public URLs · no credentials ·{" "}
            {CONFIG.realWorld.cooldownDays}-day cooldown
          </p>
        </div>
        <Link href="/admin">← Admin</Link>
      </header>

      <section className={styles.tile}>
        <h2>Kill switch · raids.real_world</h2>
        <form action={toggleRealWorldFlag} className={styles.formRow}>
          <label>
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={flag?.enabled ?? true}
            />{" "}
            Enabled
          </label>
          <button type="submit">Save flag</button>
        </form>
      </section>

      <section className={styles.tile}>
        <h2>Add target</h2>
        <form action={createTarget} className={styles.formStack}>
          <input name="handle" placeholder="handle" required />
          <input name="display_name" placeholder="Display name" required />
          <input name="public_url" placeholder="https://public.profile/…" required />
          <select name="platform" defaultValue="instagram">
            <option value="instagram">instagram</option>
            <option value="tiktok">tiktok</option>
            <option value="x">x</option>
            <option value="other">other</option>
          </select>
          <select name="kind" defaultValue="celeb">
            <option value="celeb">celeb</option>
            <option value="brand">brand</option>
          </select>
          <input
            name="delta_target"
            type="number"
            defaultValue={CONFIG.realWorld.defaultDeltaTarget}
            placeholder="Delta target"
          />
          <label>
            <input type="checkbox" name="approve_now" /> Approve now
          </label>
          <button type="submit">Create</button>
        </form>
      </section>

      <section className={styles.tile}>
        <h2>Targets ({targets.length})</h2>
        <ul className={styles.list}>
          {targets.map((t) => (
            <li key={t.id}>
              <strong>
                @{t.handle}
              </strong>{" "}
              · {t.kind} · {t.platform} · {t.status}
              {t.approved ? " · approved" : " · pending"}
              {t.cooldownUntil
                ? ` · cool until ${t.cooldownUntil.toISOString()}`
                : ""}
              <div className={styles.formRow}>
                {!t.approved || t.status !== "active" ? (
                  <form action={approveTarget}>
                    <input type="hidden" name="id" value={t.id} />
                    <button type="submit">Approve</button>
                  </form>
                ) : null}
                <form action={takedownTarget}>
                  <input type="hidden" name="id" value={t.id} />
                  <button type="submit">Takedown</button>
                </form>
                <form action={startCooldown}>
                  <input type="hidden" name="id" value={t.id} />
                  <button type="submit">Start cooldown</button>
                </form>
                <form action={setCounterTarget} className={styles.formRow}>
                  <input type="hidden" name="id" value={t.id} />
                  <input
                    name="counter_target_id"
                    placeholder="Counter target uuid"
                    defaultValue={t.counterTargetId ?? ""}
                  />
                  <button type="submit">Pair</button>
                </form>
              </div>
              {t.publicUrl ? (
                <p>
                  <a href={t.publicUrl} target="_blank" rel="noreferrer">
                    Public page
                  </a>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.tile}>
        <h2>Follower snapshots (public counts only)</h2>
        <form action={recordSnapshot} className={styles.formStack}>
          <input name="target_id" placeholder="target uuid" required />
          <input name="raid_round_id" placeholder="raid round uuid (optional)" />
          <select name="phase" defaultValue="baseline">
            <option value="baseline">baseline (T−5)</option>
            <option value="t60">t60</option>
            <option value="t120">t120</option>
          </select>
          <input name="count" type="number" min={0} placeholder="Follower count" required />
          <button type="submit">Record snapshot</button>
        </form>
      </section>

      <section className={styles.tile}>
        <h2>Recent real-world raid rounds</h2>
        <ul className={styles.list}>
          {openRaids.map(({ raidRound }) => (
            <li key={raidRound.id}>
              <code>{raidRound.id.slice(0, 8)}</code> · {raidRound.status}
              {raidRound.targetId
                ? ` · target ${raidRound.targetId.slice(0, 8)}`
                : ""}
              {raidRound.winnerTeam ? ` · winner ${raidRound.winnerTeam}` : ""}
              <form action={setTrendTier} className={styles.formRow}>
                <input type="hidden" name="raid_round_id" value={raidRound.id} />
                <select name="trend_tier" defaultValue={String(raidRound.trendTier)}>
                  <option value="0">T 0</option>
                  <option value="0.33">T 0.33</option>
                  <option value="0.66">T 0.66</option>
                  <option value="1">T 1</option>
                </select>
                <button type="submit">Set trend</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
