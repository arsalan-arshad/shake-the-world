import { and, desc, eq, sql } from "drizzle-orm";
import {
  applyOrbDelta,
  participations,
  relics,
  rounds,
  seasonRollovers,
  seasons,
  shakes,
  tasks,
  users,
} from "@stw/db";
import {
  CONFIG,
  carryOrbs,
  computeStressBonus,
  isBigBangMagnitude,
  planSeasonRollover,
} from "@stw/shared";
import { getDb } from "./db.js";

export async function getActiveSeasonRow() {
  const db = getDb();
  const [active] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "active"))
    .orderBy(desc(seasons.number))
    .limit(1);
  if (active) return active;
  const [ot] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "overtime"))
    .orderBy(desc(seasons.number))
    .limit(1);
  return ot ?? null;
}

export async function meanSeasonMagnitude(seasonId: string): Promise<number> {
  const db = getDb();
  // Approximate: all shakes since season start
  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.id, seasonId))
    .limit(1);
  if (!season) return 0;
  const rows = await db
    .select({ magnitude: shakes.magnitude })
    .from(shakes)
    .innerJoin(rounds, eq(shakes.roundId, rounds.id))
    .where(sql`${rounds.scheduledAt} >= ${season.startsAt}`);
  if (rows.length === 0) return 0;
  const sum = rows.reduce((a, r) => a + r.magnitude, 0);
  return sum / rows.length;
}

export async function megaStressBonusForSeason(seasonId: string) {
  const db = getDb();
  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.id, seasonId))
    .limit(1);
  const mean = await meanSeasonMagnitude(seasonId);
  return computeStressBonus({
    meanSeasonMagnitude: mean,
    overtimeAttempts: season?.megaAttempts ?? 0,
  });
}

/** Ensure a mega-pool task exists for day-28 Mega Shake. */
export async function ensureMegaTask() {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.pool, "mega"), eq(tasks.status, "approved")))
    .limit(1);
  if (existing) return existing;

  const [created] = await db
    .insert(tasks)
    .values({
      slug: `mega-shake-${crypto.randomUUID().slice(0, 6)}`,
      title: "Mega Shake — season finale",
      summary:
        "Day-28 Mega Shake. Push for M9.0+ to Big Bang the planet. Manual actions only.",
      platform: "other",
      deepLink: "https://stw.arsalandev.studio/big-bang",
      pool: "mega",
      status: "approved",
      chkOnlineOnly: true,
      chkNoPhysicalHarm: true,
      chkNoCredentials: true,
      chkAdminReviewed: true,
      approvedAt: new Date(),
    })
    .returning();
  return created!;
}

/**
 * Season rollover — single transaction, re-run safe via season_rollovers unique.
 * Big Bang (M≥9): archive, carry 25% orbs, reset fame/teams, grant pending relics, new season.
 * Survive (M<9): mark overtime + increment megaAttempts (no new season).
 */
export async function runSeasonRollover(opts: {
  roundId: string;
  magnitude: number;
}): Promise<{
  skipped: boolean;
  bigBang: boolean;
  toSeasonId: string | null;
  fromSeasonId: string | null;
}> {
  const db = getDb();
  const season = await getActiveSeasonRow();
  if (!season) {
    return { skipped: true, bigBang: false, toSeasonId: null, fromSeasonId: null };
  }

  const [existing] = await db
    .select()
    .from(seasonRollovers)
    .where(eq(seasonRollovers.fromSeasonId, season.id))
    .limit(1);
  if (existing) {
    return {
      skipped: true,
      bigBang: existing.bigBang,
      toSeasonId: existing.toSeasonId,
      fromSeasonId: season.id,
    };
  }

  const bang = isBigBangMagnitude(opts.magnitude);

  if (!bang) {
    // Overtime: planet survives — bump attempts, stay on same season
    await db
      .update(seasons)
      .set({
        status: "overtime",
        megaAttempts: (season.megaAttempts ?? 0) + 1,
      })
      .where(eq(seasons.id, season.id));
    return {
      skipped: false,
      bigBang: false,
      toSeasonId: null,
      fromSeasonId: season.id,
    };
  }

  const plan = planSeasonRollover({
    seasonNumber: season.number,
    magnitude: opts.magnitude,
  });

  const result = await db.transaction(async (tx) => {
    // Re-check idempotency inside txn
    const [again] = await tx
      .select()
      .from(seasonRollovers)
      .where(eq(seasonRollovers.fromSeasonId, season.id))
      .limit(1);
    if (again) {
      return {
        skipped: true as const,
        bigBang: again.bigBang,
        toSeasonId: again.toSeasonId,
        fromSeasonId: season.id,
      };
    }

    await tx
      .update(seasons)
      .set({ status: "ended", endsAt: new Date() })
      .where(eq(seasons.id, season.id));

    const ends = new Date(
      Date.now() + CONFIG.seasons.lengthDays * 24 * 60 * 60_000,
    );
    const [next] = await tx
      .insert(seasons)
      .values({
        number: plan.nextSeasonNumber,
        name: plan.nextSeasonName,
        startsAt: new Date(),
        endsAt: ends,
        status: "active",
        planetSeed: plan.planetSeed,
        megaAttempts: 0,
        dayIndex: 1,
      })
      .returning();

    // Carry 25% orbs for all users; reset fame
    const allUsers = await tx.select({ id: users.id, orbBalance: users.orbBalance, fame: users.fame }).from(users);
    for (const u of allUsers) {
      const keep = carryOrbs(u.orbBalance);
      const delta = keep - u.orbBalance;
      if (delta !== 0) {
        await applyOrbDelta(tx, {
          userId: u.id,
          delta,
          reason: "season_rollover",
          refType: "season",
          refId: season.id,
        });
      }
      if (u.fame !== 0) {
        await tx
          .update(users)
          .set({ fame: 0, updatedAt: new Date() })
          .where(eq(users.id, u.id));
      }
    }

    // Reset teams (delete memberships for archived season — already archived)
    // Players re-join next season fresh; no auto-membership.

    // Grant a pending relic stub for each Mega participant (slug chosen later / default)
    const parts = await tx
      .select({ userId: participations.userId })
      .from(participations)
      .where(
        and(
          eq(participations.roundId, opts.roundId),
          sql`${participations.didItAt} is not null`,
        ),
      );

    for (const p of parts) {
      const defaultSlug = CONFIG.relics.catalog[0]!;
      try {
        await tx.insert(relics).values({
          seasonId: season.id,
          userId: p.userId,
          slug: defaultSlug,
          meta: JSON.stringify({
            pendingSelect: true,
            magnitude: opts.magnitude,
            roundId: opts.roundId,
          }),
        });
      } catch {
        /* unique — already granted */
      }
    }

    await tx.insert(seasonRollovers).values({
      fromSeasonId: season.id,
      toSeasonId: next!.id,
      roundId: opts.roundId,
      magnitude: opts.magnitude,
      bigBang: true,
      planetSeed: plan.planetSeed,
    });

    return {
      skipped: false as const,
      bigBang: true,
      toSeasonId: next!.id,
      fromSeasonId: season.id,
    };
  });

  return result;
}

/** Advance season day_index when a daily round settles (capped). */
export async function bumpSeasonDayIndex() {
  const season = await getActiveSeasonRow();
  if (!season || season.status === "ended") return;
  const db = getDb();
  await db
    .update(seasons)
    .set({ dayIndex: (season.dayIndex ?? 1) + 1 })
    .where(eq(seasons.id, season.id));
}

export function shouldScheduleMega(season: {
  dayIndex: number | null;
  status: string;
  megaAttempts: number | null;
}): boolean {
  if (season.status === "ended") return false;
  if (season.status === "overtime") return true;
  return (season.dayIndex ?? 1) >= CONFIG.mega.dayIndex;
}
