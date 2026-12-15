import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import {
  avatarItems,
  bosses,
  bossHits,
  cities,
  dareGrants,
  dareRuns,
  participations,
  roundOptions,
  rounds,
  seasons,
  slopZones,
  tasks,
  userItems,
  worldDares,
} from "@stw/db";
import {
  CONFIG,
  bossDamageFromShake,
  bossMaxHp,
  dareInjectAllowed,
  isoWeekKey,
  shouldGrantDareReward,
  skinEndsAt,
} from "@stw/shared";
import { getDb } from "./db.js";

async function getActiveSeason() {
  const db = getDb();
  const [active] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "active"))
    .orderBy(desc(seasons.number))
    .limit(1);
  return active ?? null;
}

export async function ensureWeeklyBoss() {
  const db = getDb();
  const weekKey = isoWeekKey();
  const [existing] = await db
    .select()
    .from(bosses)
    .where(eq(bosses.weekKey, weekKey))
    .limit(1);
  if (existing) return existing;

  // Resolve previous week's active boss → escaped + slop
  await resolveEscapedBosses(weekKey);

  const season = await getActiveSeason();
  const prior = await db
    .select()
    .from(bosses)
    .orderBy(desc(bosses.createdAt))
    .limit(1);
  const weekIndex = (prior[0]?.weekIndex ?? 0) + 1;
  const maxHp = bossMaxHp(weekIndex);

  const [created] = await db
    .insert(bosses)
    .values({
      seasonId: season?.id ?? null,
      name: CONFIG.boss.name,
      hp: maxHp,
      maxHp,
      status: "active",
      weekKey,
      weekIndex,
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;
  const [again] = await db
    .select()
    .from(bosses)
    .where(eq(bosses.weekKey, weekKey))
    .limit(1);
  return again!;
}

async function resolveEscapedBosses(currentWeekKey: string) {
  const db = getDb();
  const survivors = await db
    .select()
    .from(bosses)
    .where(
      and(eq(bosses.status, "active"), sql`${bosses.weekKey} <> ${currentWeekKey}`),
    );

  for (const boss of survivors) {
    if (boss.hp <= 0) {
      await db
        .update(bosses)
        .set({ status: "defeated", hp: 0 })
        .where(eq(bosses.id, boss.id));
      await clearSlopForBossDefeat();
      continue;
    }

    await db
      .update(bosses)
      .set({ status: "escaped" })
      .where(eq(bosses.id, boss.id));
    await createSlopZones(boss.id);
  }
}

async function createSlopZones(bossId: string) {
  const db = getDb();
  const now = new Date();
  const ends = new Date(
    now.getTime() + CONFIG.boss.slopDurationDays * 24 * 60 * 60_000,
  );

  // Top cities by recent participation
  const top = await db
    .select({
      cityId: participations.cityId,
      n: sql<number>`count(*)::int`,
    })
    .from(participations)
    .where(sql`${participations.cityId} is not null`)
    .groupBy(participations.cityId)
    .orderBy(desc(sql`count(*)`))
    .limit(CONFIG.boss.slopCityCount);

  let cityIds = top.map((t) => t.cityId!).filter(Boolean);
  if (cityIds.length === 0) {
    const fallback = await db.select({ id: cities.id }).from(cities).limit(CONFIG.boss.slopCityCount);
    cityIds = fallback.map((c) => c.id);
  }

  for (const cityId of cityIds) {
    await db.insert(slopZones).values({
      cityId,
      bossId,
      orbEarnPenalty: CONFIG.boss.slopOrbPenalty,
      startsAt: now,
      endsAt: ends,
    });
  }
}

async function clearSlopForBossDefeat() {
  const db = getDb();
  const now = new Date();
  await db
    .update(slopZones)
    .set({ clearedAt: now, endsAt: now })
    .where(and(isNull(slopZones.clearedAt), or(isNull(slopZones.endsAt), gt(slopZones.endsAt, now))));
}

/** Apply shake damage to the active weekly boss (idempotent per round). */
export async function applyBossDamageFromRound(
  roundId: string,
  magnitude: number,
  impact: number,
  shakeId: string | null,
) {
  const boss = await ensureWeeklyBoss();
  if (boss.status !== "active" || boss.hp <= 0) return null;

  const db = getDb();
  const [prior] = await db
    .select()
    .from(bossHits)
    .where(and(eq(bossHits.bossId, boss.id), eq(bossHits.roundId, roundId)))
    .limit(1);
  if (prior) return { boss, damage: 0, already: true as const };

  const damage = bossDamageFromShake({ magnitude, impact });
  if (damage <= 0) return { boss, damage: 0, already: false as const };

  const newHp = Math.max(0, boss.hp - damage);
  await db.insert(bossHits).values({
    bossId: boss.id,
    shakeId,
    roundId,
    damage,
  });
  await db
    .update(bosses)
    .set({
      hp: newHp,
      status: newHp <= 0 ? "defeated" : "active",
    })
    .where(eq(bosses.id, boss.id));

  if (newHp <= 0) {
    await clearSlopForBossDefeat();
  }

  return { boss: { ...boss, hp: newHp }, damage, already: false as const };
}

export async function ensureDareCatalog() {
  const db = getDb();
  const seeds = [
    {
      slug: "potato-planet",
      title: "Potato the continents",
      description: "Hit the participation goal to turn landmasses into potatoes for 24h.",
      skinKey: "potato",
      cosmeticKey: "potato",
      rewardItemSlug: "potato-badge",
      goalTarget: CONFIG.dares.goalParticipants,
    },
    {
      slug: "pink-sky",
      title: "Paint the sky pink",
      description: "Reach the dare goal and the sky blush-pinks for a day.",
      skinKey: "pink_sky",
      cosmeticKey: "pink_sky",
      rewardItemSlug: "pink-sky-pin",
      goalTarget: CONFIG.dares.goalParticipants,
    },
    {
      slug: "hat-storm",
      title: "Hats on everyone",
      description: "Hit the goal — tiny hats rain on avatar instances for 24h.",
      skinKey: "hats",
      cosmeticKey: "hats",
      rewardItemSlug: "tiny-hat",
      goalTarget: CONFIG.dares.goalParticipants,
    },
  ] as const;

  for (const s of seeds) {
    await db
      .insert(worldDares)
      .values({ ...s, active: true })
      .onConflictDoNothing();
    await db
      .insert(avatarItems)
      .values({
        slug: s.rewardItemSlug,
        name: s.title,
        kind: "collectible",
      })
      .onConflictDoNothing();
  }
}

/** Inject a World Dare option at most once per cooldown window. */
export async function maybeInjectWorldDare(roundId: string) {
  await ensureDareCatalog();
  const db = getDb();

  const [lastRun] = await db
    .select()
    .from(dareRuns)
    .orderBy(desc(dareRuns.createdAt))
    .limit(1);
  if (!dareInjectAllowed(lastRun?.createdAt ?? null)) return null;

  const dares = await db
    .select()
    .from(worldDares)
    .where(eq(worldDares.active, true));
  if (dares.length === 0) return null;
  const dare = dares[Math.floor(Math.random() * dares.length)]!;

  const [task] = await db
    .insert(tasks)
    .values({
      slug: `dare-${dare.slug}-${crypto.randomUUID().slice(0, 6)}`,
      title: `World Dare · ${dare.title}`,
      summary: dare.description,
      platform: "other",
      deepLink: "https://stw.arsalandev.studio/boss",
      pool: "dare",
      status: "approved",
      chkOnlineOnly: true,
      chkNoPhysicalHarm: true,
      chkNoCredentials: true,
      chkAdminReviewed: true,
      approvedAt: new Date(),
    })
    .returning();

  const [run] = await db
    .insert(dareRuns)
    .values({
      dareId: dare.id,
      roundId,
      taskId: task!.id,
      status: "open",
      progress: 0,
    })
    .returning();

  return { taskId: task!.id, dareRunId: run!.id, dare };
}

/** After compute: update dare progress; grant rewards once when goal met. */
export async function settleDareForRound(roundId: string) {
  const db = getDb();
  const [run] = await db
    .select()
    .from(dareRuns)
    .where(eq(dareRuns.roundId, roundId))
    .limit(1);
  if (!run || run.status !== "open") return null;

  const [dare] = await db
    .select()
    .from(worldDares)
    .where(eq(worldDares.id, run.dareId))
    .limit(1);
  if (!dare) return null;

  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);

  // Only count if the dare task won the vote.
  if (round?.winningOptionId) {
    const [opt] = await db
      .select()
      .from(roundOptions)
      .where(eq(roundOptions.id, round.winningOptionId))
      .limit(1);
    if (opt && run.taskId && opt.taskId !== run.taskId) {
      return { run, won: false as const };
    }
  }

  const parts = await db
    .select()
    .from(participations)
    .where(
      and(
        eq(participations.roundId, roundId),
        sql`${participations.didItAt} is not null`,
      ),
    );

  const progress = parts.length;
  await db
    .update(dareRuns)
    .set({ progress })
    .where(eq(dareRuns.id, run.id));

  if (progress < dare.goalTarget) return { run, won: false as const };

  const ends = skinEndsAt();
  await db
    .update(dareRuns)
    .set({ status: "won", skinEndsAt: ends })
    .where(eq(dareRuns.id, run.id));

  let itemId: string | null = null;
  if (dare.rewardItemSlug) {
    const [item] = await db
      .select()
      .from(avatarItems)
      .where(eq(avatarItems.slug, dare.rewardItemSlug))
      .limit(1);
    itemId = item?.id ?? null;
  }

  for (const p of parts) {
    const [existingGrant] = await db
      .select()
      .from(dareGrants)
      .where(
        and(eq(dareGrants.dareRunId, run.id), eq(dareGrants.userId, p.userId)),
      )
      .limit(1);
    if (!shouldGrantDareReward(Boolean(existingGrant))) continue;

    try {
      await db.insert(dareGrants).values({
        dareRunId: run.id,
        userId: p.userId,
        itemId,
      });
      if (itemId) {
        const [owned] = await db
          .select()
          .from(userItems)
          .where(
            and(eq(userItems.userId, p.userId), eq(userItems.itemId, itemId)),
          )
          .limit(1);
        if (!owned) {
          await db.insert(userItems).values({
            userId: p.userId,
            itemId,
            equipped: false,
          });
        }
      }
    } catch (err) {
      console.warn("[@stw/worker] dare grant skip", err);
    }
  }

  return { run, won: true as const, skinEndsAt: ends };
}

export async function getActivePlanetSkin(): Promise<string> {
  const db = getDb();
  const now = new Date();
  const [run] = await db
    .select({
      skinKey: worldDares.skinKey,
      skinEndsAt: dareRuns.skinEndsAt,
    })
    .from(dareRuns)
    .innerJoin(worldDares, eq(dareRuns.dareId, worldDares.id))
    .where(
      and(
        eq(dareRuns.status, "won"),
        gt(dareRuns.skinEndsAt, now),
      ),
    )
    .orderBy(desc(dareRuns.skinEndsAt))
    .limit(1);
  return run?.skinKey ?? "default";
}
