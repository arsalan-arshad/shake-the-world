import { and, desc, eq, sql } from "drizzle-orm";
import {
  featureFlags,
  followerSnapshots,
  raidRounds,
  raids,
  realWorldNominations,
  realWorldTargets,
  seasonMemberships,
  seasons,
} from "@stw/db";
import { CONFIG, isTargetEligible } from "@stw/shared";
import { getDb } from "@/lib/db";

export async function isRealWorldRaidEnabled() {
  const db = getDb();
  const [row] = await db
    .select()
    .from(featureFlags)
    .where(eq(featureFlags.key, "raids.real_world"))
    .limit(1);
  return row?.enabled ?? true;
}

export async function listEligibleTargets() {
  const db = getDb();
  const rows = await db.select().from(realWorldTargets);
  const now = new Date();
  return rows.filter((t) =>
    isTargetEligible(
      {
        approved: t.approved,
        status: t.status,
        cooldownUntil: t.cooldownUntil,
      },
      now,
    ),
  );
}

export async function getOpenRealWorldRaidRound() {
  const db = getDb();
  const [row] = await db
    .select({
      raidRound: raidRounds,
      raid: raids,
      target: realWorldTargets,
    })
    .from(raidRounds)
    .innerJoin(raids, eq(raidRounds.raidId, raids.id))
    .leftJoin(realWorldTargets, eq(raidRounds.targetId, realWorldTargets.id))
    .where(
      and(
        eq(raids.kind, "real_world"),
        sql`${raidRounds.status} in ('open', 'scoring')`,
      ),
    )
    .orderBy(desc(raidRounds.createdAt))
    .limit(1);
  return row ?? null;
}

export async function nominationProgress(targetId: string) {
  const db = getDb();
  const rows = await db
    .select({
      userId: realWorldNominations.nominatorUserId,
    })
    .from(realWorldNominations)
    .where(
      and(
        eq(realWorldNominations.targetId, targetId),
        eq(realWorldNominations.status, "pending"),
      ),
    );
  const unique = new Set(rows.map((r) => r.userId).filter(Boolean));
  return {
    count: unique.size,
    threshold: CONFIG.realWorld.nominationThreshold,
    ready: unique.size >= CONFIG.realWorld.nominationThreshold,
  };
}

export async function getUserTeam(userId: string) {
  const db = getDb();
  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "active"))
    .orderBy(desc(seasons.number))
    .limit(1);
  if (!season) return null;
  const [mem] = await db
    .select()
    .from(seasonMemberships)
    .where(
      and(
        eq(seasonMemberships.seasonId, season.id),
        eq(seasonMemberships.userId, userId),
      ),
    )
    .limit(1);
  return mem?.team ?? null;
}

export async function latestSnapshotsForTarget(
  targetId: string,
  raidRoundId?: string | null,
) {
  const db = getDb();
  const phases = ["baseline", "t60", "t120"] as const;
  const out: Record<string, number | null> = {
    baseline: null,
    t60: null,
    t120: null,
  };
  for (const phase of phases) {
    const conds = [
      eq(followerSnapshots.targetId, targetId),
      eq(followerSnapshots.phase, phase),
    ];
    if (raidRoundId) {
      conds.push(eq(followerSnapshots.raidRoundId, raidRoundId));
    }
    const [row] = await db
      .select()
      .from(followerSnapshots)
      .where(and(...conds))
      .orderBy(desc(followerSnapshots.recordedAt))
      .limit(1);
    out[phase] = row?.count ?? null;
  }
  return out;
}
