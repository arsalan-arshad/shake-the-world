import { and, desc, eq, sql } from "drizzle-orm";
import {
  applyFameDelta,
  featureFlags,
  followerSnapshots,
  participations,
  proofs,
  raidRounds,
  raids,
  realWorldNominations,
  realWorldTargets,
  seasonMemberships,
  seasons,
  tasks,
} from "@stw/db";
import {
  CONFIG,
  cooldownUntilFrom,
  isTargetEligible,
  raidImpact,
  scoreRaidSides,
} from "@stw/shared";
import { getDb } from "./db.js";

export async function isRealWorldEnabled() {
  const db = getDb();
  const [row] = await db
    .select()
    .from(featureFlags)
    .where(eq(featureFlags.key, "raids.real_world"))
    .limit(1);
  return row?.enabled ?? true;
}

/** Find an approved target with enough pending villain nominations. */
export async function findReadyNominationTarget() {
  if (!(await isRealWorldEnabled())) return null;
  const db = getDb();
  const now = new Date();
  const targets = await db.select().from(realWorldTargets);
  const eligible = targets.filter((t) =>
    isTargetEligible(
      {
        approved: t.approved,
        status: t.status,
        cooldownUntil: t.cooldownUntil,
      },
      now,
    ),
  );

  for (const target of eligible) {
    const noms = await db
      .select({
        userId: realWorldNominations.nominatorUserId,
      })
      .from(realWorldNominations)
      .where(
        and(
          eq(realWorldNominations.targetId, target.id),
          eq(realWorldNominations.status, "pending"),
        ),
      );
    const unique = new Set(noms.map((n) => n.userId).filter(Boolean));
    if (unique.size >= CONFIG.realWorld.nominationThreshold) {
      return target;
    }
  }
  return null;
}

/**
 * Inject a real-world Unfollow Raid option into a freshly created round.
 * Returns the task id used, or null if nothing injected.
 */
export async function maybeInjectRealWorldRaid(roundId: string, seasonId: string) {
  const target = await findReadyNominationTarget();
  if (!target) return null;

  const db = getDb();
  const platform =
    target.platform === "instagram" ||
    target.platform === "tiktok" ||
    target.platform === "x"
      ? target.platform
      : "other";

  const publicUrl =
    target.publicUrl ??
    (platform === "x"
      ? `https://x.com/${target.handle}`
      : platform === "tiktok"
        ? `https://www.tiktok.com/@${target.handle}`
        : `https://instagram.com/${target.handle}`);

  const [task] = await db
    .insert(tasks)
    .values({
      slug: `unfollow-raid-${target.handle}-${crypto.randomUUID().slice(0, 6)}`,
      title: `Unfollow Raid · @${target.handle}`,
      summary:
        `Villains unfollow @${target.handle} by hand. Heroes Counter Shake ` +
        `(follow the paired public account). Deep links only — no bots.`,
      platform,
      deepLink: publicUrl,
      pool: "raid",
      status: "approved",
      chkOnlineOnly: true,
      chkNoPhysicalHarm: true,
      chkNoCredentials: true,
      chkAdminReviewed: true,
      approvedBy: target.approvedBy,
      approvedAt: new Date(),
    })
    .returning();

  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.id, seasonId))
    .limit(1);

  const [raid] = await db
    .insert(raids)
    .values({
      seasonId: season?.id ?? seasonId,
      kind: "real_world",
      status: "open",
      startsAt: new Date(),
    })
    .returning();

  const [raidRound] = await db
    .insert(raidRounds)
    .values({
      raidId: raid!.id,
      roundId,
      targetId: target.id,
      counterTargetId: target.counterTargetId,
      taskId: task!.id,
      status: "open",
    })
    .returning();

  await db
    .update(realWorldNominations)
    .set({ status: "consumed" })
    .where(
      and(
        eq(realWorldNominations.targetId, target.id),
        eq(realWorldNominations.status, "pending"),
      ),
    );

  await db
    .update(realWorldTargets)
    .set({ cooldownUntil: cooldownUntilFrom() })
    .where(eq(realWorldTargets.id, target.id));

  return { taskId: task!.id, raidRoundId: raidRound!.id, targetId: target.id };
}

export async function computeRealWorldImpact(roundId: string): Promise<{
  impact: number;
  dScore: number;
  winnerTeam: "hero" | "villain" | null;
  raidRoundId: string | null;
  cancelled: boolean;
}> {
  const db = getDb();
  const [rr] = await db
    .select()
    .from(raidRounds)
    .where(eq(raidRounds.roundId, roundId))
    .limit(1);

  if (!rr) {
    return {
      impact: 0,
      dScore: 0,
      winnerTeam: null,
      raidRoundId: null,
      cancelled: false,
    };
  }

  if (!(await isRealWorldEnabled())) {
    await db
      .update(raidRounds)
      .set({ status: "cancelled" })
      .where(eq(raidRounds.id, rr.id));
    await db
      .update(raids)
      .set({ status: "cancelled" })
      .where(eq(raids.id, rr.raidId));
    return {
      impact: 0,
      dScore: 0,
      winnerTeam: null,
      raidRoundId: rr.id,
      cancelled: true,
    };
  }

  const [target] = rr.targetId
    ? await db
        .select()
        .from(realWorldTargets)
        .where(eq(realWorldTargets.id, rr.targetId))
        .limit(1)
    : [];

  const baseline = rr.baselineCount;
  const result = rr.resultCount120 ?? rr.resultCount60;
  if (baseline == null || result == null || !target) {
    // No snapshots yet — impact 0 but leave open for later admin entry / rescoring
    return {
      impact: 0,
      dScore: 0,
      winnerTeam: null,
      raidRoundId: rr.id,
      cancelled: false,
    };
  }

  let counterBaseline: number | null = null;
  let counterResult: number | null = null;
  if (rr.counterTargetId) {
    const snaps = await db
      .select()
      .from(followerSnapshots)
      .where(eq(followerSnapshots.targetId, rr.counterTargetId))
      .orderBy(desc(followerSnapshots.recordedAt));
    const base = snaps.find((s) => s.phase === "baseline");
    const fin =
      snaps.find((s) => s.phase === "t120") ??
      snaps.find((s) => s.phase === "t60");
    counterBaseline = base?.count ?? null;
    counterResult = fin?.count ?? null;
  }

  const scored = scoreRaidSides({
    baseline,
    result,
    counterBaseline,
    counterResult,
    deltaTarget: target.deltaTarget,
  });

  const proofRows = await db
    .select()
    .from(proofs)
    .where(eq(proofs.roundId, roundId));
  const submitted = proofRows.length;
  const accepted = proofRows.filter((p) => p.trustWeight > 0).length;
  const Q = submitted === 0 ? 0 : accepted / submitted;

  const impact = raidImpact({
    trendTier: rr.trendTier ?? 0,
    deltaNorm: scored.dScore,
    proofQuality: Q,
  });

  await db
    .update(raidRounds)
    .set({
      status: "settled",
      winnerTeam: scored.winnerTeam,
      dScore: scored.dScore,
      resultCount120: rr.resultCount120 ?? result,
    })
    .where(eq(raidRounds.id, rr.id));

  await db
    .update(raids)
    .set({ status: "settled", winnerTeam: scored.winnerTeam })
    .where(eq(raids.id, rr.raidId));

  if (scored.winnerTeam) {
    await awardRealWorldFame(roundId, scored.winnerTeam, rr.id);
  }

  return {
    impact,
    dScore: scored.dScore,
    winnerTeam: scored.winnerTeam,
    raidRoundId: rr.id,
    cancelled: false,
  };
}

async function awardRealWorldFame(
  roundId: string,
  winnerTeam: "hero" | "villain",
  raidRoundId: string,
) {
  const db = getDb();
  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "active"))
    .orderBy(desc(seasons.number))
    .limit(1);
  if (!season) return;

  const parts = await db
    .select({ userId: participations.userId })
    .from(participations)
    .where(
      and(
        eq(participations.roundId, roundId),
        sql`${participations.didItAt} is not null`,
      ),
    );

  for (const p of parts) {
    const [mem] = await db
      .select()
      .from(seasonMemberships)
      .where(
        and(
          eq(seasonMemberships.seasonId, season.id),
          eq(seasonMemberships.userId, p.userId),
          eq(seasonMemberships.team, winnerTeam),
        ),
      )
      .limit(1);
    if (!mem) continue;
    try {
      await applyFameDelta(db, {
        userId: p.userId,
        delta: CONFIG.realWorld.fameWinBonus,
        reason: "real_world_raid_win",
        seasonId: season.id,
        refType: "raid_round",
        refId: raidRoundId,
      });
    } catch (err) {
      console.warn("[@stw/worker] real-world fame failed", err);
    }
  }
}

/** Prefer epicenter among winning-team participants when a raid settled. */
export async function epicenterForWinningTeam(
  roundId: string,
  winnerTeam: "hero" | "villain" | null,
  fallbackCityId: string | null,
) {
  if (!winnerTeam) return fallbackCityId;
  const db = getDb();
  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "active"))
    .orderBy(desc(seasons.number))
    .limit(1);
  if (!season) return fallbackCityId;

  const rows = await db
    .select({
      cityId: participations.cityId,
      weight: proofs.trustWeight,
      team: seasonMemberships.team,
    })
    .from(proofs)
    .innerJoin(
      participations,
      and(
        eq(participations.roundId, proofs.roundId),
        eq(participations.userId, proofs.userId),
      ),
    )
    .innerJoin(
      seasonMemberships,
      and(
        eq(seasonMemberships.userId, proofs.userId),
        eq(seasonMemberships.seasonId, season.id),
      ),
    )
    .where(and(eq(proofs.roundId, roundId), eq(seasonMemberships.team, winnerTeam)));

  const byCity = new Map<string, number>();
  for (const r of rows) {
    if (!r.cityId) continue;
    byCity.set(r.cityId, (byCity.get(r.cityId) ?? 0) + r.weight);
  }
  let bestId: string | null = null;
  let best = -1;
  for (const [id, w] of byCity) {
    if (w > best) {
      best = w;
      bestId = id;
    }
  }
  return bestId ?? fallbackCityId;
}
