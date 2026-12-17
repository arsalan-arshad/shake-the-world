import { and, asc, desc, eq, gt, lte, sql } from "drizzle-orm";
import {
  aftershocks,
  applyFameDelta,
  applyOrbDelta,
  cities,
  participations,
  proofs,
  raidActions,
  raids,
  roundOptions,
  rounds,
  seasons,
  shakes,
  spotlights,
  swings,
  tasks,
  users,
} from "@stw/db";
import {
  CONFIG,
  STW_EVENTS_CHANNEL,
  buildTimeline,
  canTransition,
  buildQuakeFx,
  computeMagnitude,
  quakeTitle,
  resolveSchedulePreset,
  roundJobId,
  type RoundStatus,
  type RoundTimeline,
  type StwBusEvent,
} from "@stw/shared";
import { getDb } from "./db.js";
import type { Queue } from "bullmq";
import type { RoundJob } from "./queues.js";
import {
  broadcastPush,
  notifyGhostWarnings,
  notifyRaidPush,
} from "./push.js";
import { createRedisConnection } from "./redis.js";
import {
  computeRealWorldImpact,
  epicenterForWinningTeam,
  maybeInjectRealWorldRaid,
} from "./real-world.js";
import {
  applyBossDamageFromRound,
  ensureWeeklyBoss,
  maybeInjectWorldDare,
  settleDareForRound,
} from "./boss.js";
import {
  bumpSeasonDayIndex,
  ensureMegaTask,
  getActiveSeasonRow,
  megaStressBonusForSeason,
  runSeasonRollover,
  shouldScheduleMega,
} from "./big-bang.js";

let busRedis: ReturnType<typeof createRedisConnection> | null = null;

function getBusRedis() {
  if (!process.env.REDIS_URL) return null;
  if (!busRedis) busRedis = createRedisConnection();
  return busRedis;
}

async function publishRoundStatus(round: {
  id: string;
  status: string;
  dayKey: string;
}) {
  const redis = getBusRedis();
  if (!redis) return;
  const evt: StwBusEvent = {
    type: "round.status",
    roundId: round.id,
    status: round.status,
    dayKey: round.dayKey,
  };
  await redis.publish(STW_EVENTS_CHANNEL, JSON.stringify(evt));
}

function timelineForNewRound(dayKey?: string): RoundTimeline {
  const preset = resolveSchedulePreset(process.env.SCHEDULE_PRESET);
  if (preset === "dev-fast") return buildTimeline("dev-fast");
  return buildTimeline("production", { dayKey });
}

/**
 * DB check `tasks_approved_requires_checklist` requires approved_by NOT NULL.
 * Resolve bootstrap admin or create a durable system approver.
 */
async function resolveTaskApproverId(explicit?: string): Promise<string> {
  if (explicit) return explicit;
  const db = getDb();
  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  if (adminEmail) {
    const [byEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);
    if (byEmail) return byEmail.id;
  }
  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "admin"))
    .limit(1);
  if (admin) return admin.id;

  const systemEmail = "system-tasks@stw.local";
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, systemEmail))
    .limit(1);
  if (existing) return existing.id;

  const [created] = await db
    .insert(users)
    .values({
      email: systemEmail,
      name: "STW System",
      role: "admin",
      ageGateOk: true,
    })
    .returning({ id: users.id });
  if (!created) throw new Error("Failed to create system task approver");
  console.log("[@stw/worker] created system task approver for demo tasks");
  return created.id;
}

export async function ensureDemoApprovedTasks(adminUserId?: string) {
  const db = getDb();
  const approved = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(eq(tasks.status, "approved"))
    .limit(CONFIG.rounds.optionsPerRound);

  if (approved.length >= CONFIG.rounds.optionsPerRound) {
    return approved.length;
  }

  const approverId = await resolveTaskApproverId(adminUserId);
  const needed = CONFIG.rounds.optionsPerRound - approved.length;
  const samples = [
    {
      slug: `demo-follow-a-friend-${crypto.randomUUID().slice(0, 6)}`,
      title: "Follow a friend on Instagram",
      summary: "Open Instagram and follow one friend you like. Manual only.",
      platform: "instagram" as const,
      deepLink: "https://instagram.com/",
    },
    {
      slug: `demo-like-three-${crypto.randomUUID().slice(0, 6)}`,
      title: "Like three posts on X",
      summary: "Open X and like three posts. Manual only — no bots.",
      platform: "x" as const,
      deepLink: "https://x.com/",
    },
    {
      slug: `demo-watch-tiktok-${crypto.randomUUID().slice(0, 6)}`,
      title: "Watch one TikTok fully",
      summary: "Open TikTok and watch one video end-to-end. Manual only.",
      platform: "tiktok" as const,
      deepLink: "https://www.tiktok.com/",
    },
  ].slice(0, needed);

  for (const s of samples) {
    await db.insert(tasks).values({
      ...s,
      pool: "daily",
      status: "approved",
      chkOnlineOnly: true,
      chkNoPhysicalHarm: true,
      chkNoCredentials: true,
      chkAdminReviewed: true,
      approvedBy: approverId,
      approvedAt: new Date(),
      createdBy: approverId,
    });
  }
  return approved.length + samples.length;
}

export async function createDailyRound(dayKey?: string) {
  const db = getDb();
  const timeline = timelineForNewRound(dayKey);

  const existing = await db
    .select()
    .from(rounds)
    .where(eq(rounds.dayKey, timeline.dayKey))
    .limit(1);

  await ensureDemoApprovedTasks();

  const season = await getOrCreateActiveSeason();
  const mega = shouldScheduleMega(season);

  let taskIds: string[];
  if (mega) {
    const megaTask = await ensureMegaTask();
    // Mega Shake: single option (finale) — pad with daily fillers for vote UI
    const fillers = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.status, "approved"), eq(tasks.pool, "daily")))
      .orderBy(sql`random()`)
      .limit(CONFIG.rounds.optionsPerRound - 1);
    taskIds = [megaTask.id, ...fillers.map((t) => t.id)].slice(
      0,
      CONFIG.rounds.optionsPerRound,
    );
    while (taskIds.length < CONFIG.rounds.optionsPerRound) {
      taskIds.push(megaTask.id);
    }
  } else {
    const pool = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.status, "approved"), eq(tasks.pool, "daily")))
      .orderBy(sql`random()`)
      .limit(CONFIG.rounds.optionsPerRound);

    if (pool.length < CONFIG.rounds.optionsPerRound) {
      throw new Error(
        `Need ${CONFIG.rounds.optionsPerRound} approved daily tasks; found ${pool.length}`,
      );
    }
    taskIds = pool.map((t) => t.id);
  }

  if (existing[0]) {
    const optionRows = await db
      .select({ id: roundOptions.id })
      .from(roundOptions)
      .where(eq(roundOptions.roundId, existing[0].id));
    if (optionRows.length === 0) {
      // Repair rounds inserted before options (e.g. boss/raid threw mid-create).
      await db.insert(roundOptions).values(
        taskIds.map((taskId, i) => ({
          roundId: existing[0]!.id,
          taskId,
          sortOrder: i,
        })),
      );
      console.log(
        `[@stw/worker] repaired empty options for round ${existing[0].id}`,
      );
    }
    return { round: existing[0], created: false as const, timeline };
  }

  const [round] = await db
    .insert(rounds)
    .values({
      dayKey: timeline.dayKey,
      status: "scheduled",
      scheduledAt: timeline.scheduledAt,
      votingStartsAt: timeline.votingStartsAt,
      shakeStartsAt: timeline.shakeStartsAt,
    })
    .returning();

  if (!round) throw new Error("Failed to insert round");

  // Insert options immediately so a later boss/raid failure cannot leave an
  // option-less round that blocks future createDailyRound calls.
  await db.insert(roundOptions).values(
    taskIds.map((taskId, i) => ({
      roundId: round.id,
      taskId,
      sortOrder: i,
    })),
  );

  try {
    await ensureWeeklyBoss();

    if (!mega) {
      const injected = await maybeInjectRealWorldRaid(round.id, season.id);
      if (injected) {
        const last = CONFIG.rounds.optionsPerRound - 1;
        await db
          .update(roundOptions)
          .set({ taskId: injected.taskId })
          .where(
            and(
              eq(roundOptions.roundId, round.id),
              eq(roundOptions.sortOrder, last),
            ),
          );
      } else {
        const dare = await maybeInjectWorldDare(round.id);
        if (dare) {
          const last = CONFIG.rounds.optionsPerRound - 1;
          await db
            .update(roundOptions)
            .set({ taskId: dare.taskId })
            .where(
              and(
                eq(roundOptions.roundId, round.id),
                eq(roundOptions.sortOrder, last),
              ),
            );
        }
      }
    }
  } catch (err) {
    console.error(
      `[@stw/worker] post-create boss/raid hook failed round=${round.id}`,
      err,
    );
  }

  return { round, created: true as const, timeline, mega };
}

export async function scheduleTransitionJobs(
  queue: Queue<RoundJob>,
  roundId: string,
  timeline: RoundTimeline,
  fromStatus: RoundStatus = "scheduled",
) {
  const chain: Array<{ from: RoundStatus; to: RoundStatus; at: Date }> = [
    { from: "scheduled", to: "voting", at: timeline.votingStartsAt },
    { from: "voting", to: "countdown", at: timeline.countdownAt },
    { from: "countdown", to: "shake", at: timeline.shakeStartsAt },
    { from: "shake", to: "proof", at: timeline.proofStartsAt },
    { from: "proof", to: "compute", at: timeline.computeAt },
    { from: "compute", to: "reveal", at: timeline.revealAt },
    {
      from: "reveal",
      to: "aftershocks",
      at: timeline.aftershockAts[0] ?? timeline.settledAt,
    },
    { from: "aftershocks", to: "settled", at: timeline.settledAt },
  ];

  const order: RoundStatus[] = [
    "scheduled",
    "voting",
    "countdown",
    "shake",
    "proof",
    "compute",
    "reveal",
    "aftershocks",
    "settled",
  ];
  const startIdx = order.indexOf(fromStatus);

  for (const step of chain) {
    if (order.indexOf(step.from) < startIdx) continue;
    const delay = Math.max(0, step.at.getTime() - Date.now());
    await queue.add(
      "transition",
      { kind: "transition", roundId, from: step.from, to: step.to },
      {
        jobId: roundJobId(roundId, step.to),
        delay,
        removeOnComplete: 1000,
        removeOnFail: 5000,
        attempts: 5,
        backoff: { type: "exponential", delay: 2000 },
      },
    );
  }
}

async function lockWinner(roundId: string) {
  const db = getDb();
  const options = await db
    .select()
    .from(roundOptions)
    .where(eq(roundOptions.roundId, roundId))
    .orderBy(desc(roundOptions.voteCount), desc(roundOptions.swingWeight), asc(roundOptions.sortOrder));

  const winner = options[0];
  if (!winner) throw new Error(`No options for round ${roundId}`);

  await db
    .update(rounds)
    .set({ winningOptionId: winner.id })
    .where(eq(rounds.id, roundId));

  return winner;
}

async function runCompute(roundId: string) {
  const db = getDb();
  const parts = await db
    .select()
    .from(participations)
    .where(eq(participations.roundId, roundId));
  const proofRows = await db
    .select()
    .from(proofs)
    .where(eq(proofs.roundId, roundId));

  // trustWeight already includes late half-weight from proof submit
  const pEff =
    proofRows.reduce((sum, p) => sum + p.trustWeight, 0) || parts.length;

  const rw = await computeRealWorldImpact(roundId);
  const impact = rw.impact;

  // Mega Shake stress bonus B when winning task is pool=mega
  let bonus = 0;
  const [roundRow] = await db
    .select()
    .from(rounds)
    .where(eq(rounds.id, roundId))
    .limit(1);
  if (roundRow?.winningOptionId) {
    const [opt] = await db
      .select()
      .from(roundOptions)
      .where(eq(roundOptions.id, roundRow.winningOptionId))
      .limit(1);
    if (opt) {
      const [task] = await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, opt.taskId))
        .limit(1);
      if (task?.pool === "mega") {
        const season = await getActiveSeasonRow();
        if (season) {
          bonus = await megaStressBonusForSeason(season.id);
        }
      }
    }
  }

  const magnitude = computeMagnitude({
    pEff: Math.max(pEff, 0),
    impact,
    bonus,
  });

  // Epicenter: city with most trust-weighted proofs (fallback null)
  const byCity = new Map<string, number>();
  for (const p of proofRows) {
    const part = parts.find((x) => x.userId === p.userId);
    if (!part?.cityId) continue;
    byCity.set(part.cityId, (byCity.get(part.cityId) ?? 0) + p.trustWeight);
  }
  let epicenterCityId: string | null = null;
  let best = -1;
  for (const [cityId, w] of byCity) {
    if (w > best) {
      best = w;
      epicenterCityId = cityId;
    }
  }

  epicenterCityId = await epicenterForWinningTeam(
    roundId,
    rw.winnerTeam,
    epicenterCityId,
  );

  let cityName: string | null = null;
  if (epicenterCityId) {
    const [city] = await db
      .select()
      .from(cities)
      .where(eq(cities.id, epicenterCityId))
      .limit(1);
    cityName = city?.name ?? null;
  }

  const title = quakeTitle(magnitude, cityName);

  await db
    .update(rounds)
    .set({
      magnitude,
      epicenterCityId,
      title,
    })
    .where(eq(rounds.id, roundId));

  const [shake] = await db
    .insert(shakes)
    .values({
      roundId,
      magnitude,
      impact,
      pEff,
      epicenterCityId,
    })
    .returning();

  await applyBossDamageFromRound(
    roundId,
    magnitude,
    impact,
    shake?.id ?? null,
  );
  await settleDareForRound(roundId);

  return {
    magnitude,
    epicenterCityId,
    title,
    pEff,
    impact,
    bonus,
    realWorld: rw,
  };
}

async function ensureDemoAftershockTasks(adminUserId?: string) {
  const db = getDb();
  const existing = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.status, "approved"), eq(tasks.pool, "aftershock")))
    .limit(CONFIG.aftershocks.maxSlots);

  if (existing.length >= CONFIG.aftershocks.maxSlots) {
    return existing.map((t) => t.id);
  }

  let approver = adminUserId ?? null;
  if (!approver) {
    const [admin] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, "admin"))
      .limit(1);
    approver = admin?.id ?? null;
  }
  if (!approver) {
    // Checklist DB constraint needs approved_by; skip until an admin exists.
    return existing.map((t) => t.id);
  }

  const samples = [
    {
      slug: `aftershock-repost-quake-${crypto.randomUUID().slice(0, 6)}`,
      title: "Repost today's quake card",
      summary: "Share the shake result story card once. Manual only.",
      platform: "x" as const,
      deepLink: "https://x.com/",
    },
    {
      slug: `aftershock-like-three-${crypto.randomUUID().slice(0, 6)}`,
      title: "Like three posts about the shake",
      summary: "Open your feed and like three related posts by hand.",
      platform: "instagram" as const,
      deepLink: "https://instagram.com/",
    },
    {
      slug: `aftershock-watch-clip-${crypto.randomUUID().slice(0, 6)}`,
      title: "Watch one quake reaction clip",
      summary: "Watch one short reaction video end-to-end. Manual only.",
      platform: "tiktok" as const,
      deepLink: "https://www.tiktok.com/",
    },
    {
      slug: `aftershock-comment-kind-${crypto.randomUUID().slice(0, 6)}`,
      title: "Leave one kind public comment",
      summary: "Comment once on a public post about the shake. No pile-ons.",
      platform: "other" as const,
      deepLink: "https://example.com/",
    },
  ].slice(0, CONFIG.aftershocks.maxSlots - existing.length);

  const ids = existing.map((t) => t.id);
  for (const s of samples) {
    const [row] = await db
      .insert(tasks)
      .values({
        ...s,
        pool: "aftershock",
        status: "approved",
        chkOnlineOnly: true,
        chkNoPhysicalHarm: true,
        chkNoCredentials: true,
        chkAdminReviewed: true,
        approvedBy: approver,
        approvedAt: new Date(),
        createdBy: approver,
      })
      .returning({ id: tasks.id });
    if (row) ids.push(row.id);
  }
  return ids;
}

/** Queue of activate jobs — set by scheduleAftershockActivations. */
let aftershockQueue: Queue<RoundJob> | null = null;

export function bindAftershockQueue(queue: Queue<RoundJob>) {
  aftershockQueue = queue;
}

export async function activateAftershock(aftershockId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(aftershocks)
    .where(eq(aftershocks.id, aftershockId))
    .limit(1);
  if (!row) return { activated: false as const, reason: "missing" };
  if (row.status === "active" || row.status === "settled") {
    return { activated: false as const, reason: "already" };
  }
  await db
    .update(aftershocks)
    .set({ status: "active" })
    .where(and(eq(aftershocks.id, aftershockId), eq(aftershocks.status, "scheduled")));
  return { activated: true as const };
}

async function maybeScheduleAftershocks(roundId: string, magnitude: number) {
  if (magnitude < CONFIG.magnitude.aftershockMinMagnitude) return;
  const db = getDb();
  const [shake] = await db
    .select()
    .from(shakes)
    .where(eq(shakes.roundId, roundId))
    .orderBy(desc(shakes.createdAt))
    .limit(1);
  if (!shake) return;

  const existing = await db
    .select({ id: aftershocks.id })
    .from(aftershocks)
    .where(eq(aftershocks.parentShakeId, shake.id))
    .limit(1);
  if (existing[0]) return;

  const timeline = timelineForNewRound(
    (await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1))[0]
      ?.dayKey,
  );

  const taskIds = await ensureDemoAftershockTasks();
  const slots = timeline.aftershockAts.slice(0, CONFIG.aftershocks.maxSlots);
  for (let i = 0; i < slots.length; i++) {
    const at = slots[i]!;
    const taskId = taskIds[i % taskIds.length] ?? null;
    const [row] = await db
      .insert(aftershocks)
      .values({
        parentShakeId: shake.id,
        taskId,
        scheduledAt: at,
        magnitudeBonus: 0,
        status: "scheduled",
      })
      .returning();
    if (row && aftershockQueue) {
      const delay = Math.max(0, at.getTime() - Date.now());
      await aftershockQueue.add(
        "activate-aftershock",
        { kind: "activate-aftershock", aftershockId: row.id },
        {
          jobId: `aftershock-activate-${row.id}`,
          delay,
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      );
    } else if (row && at.getTime() <= Date.now()) {
      await db
        .update(aftershocks)
        .set({ status: "active" })
        .where(eq(aftershocks.id, row.id));
    }
  }
}

export async function applyTransition(
  roundId: string,
  from: RoundStatus,
  to: RoundStatus,
) {
  if (!canTransition(from, to)) {
    throw new Error(`Illegal transition ${from} → ${to}`);
  }

  const db = getDb();
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
  if (!round) throw new Error(`Round ${roundId} not found`);

  // Idempotent: already past or at target
  if (round.status === to) {
    return { skipped: true as const, reason: "already_at_target", round };
  }
  if (round.status !== from) {
    // If we've already moved forward, treat as success (duplicate job)
    const order: RoundStatus[] = [
      "scheduled",
      "voting",
      "countdown",
      "shake",
      "proof",
      "compute",
      "reveal",
      "aftershocks",
      "settled",
    ];
    if (order.indexOf(round.status) >= order.indexOf(to)) {
      return { skipped: true as const, reason: "already_past", round };
    }
    throw new Error(`Round ${roundId} is ${round.status}, expected ${from}`);
  }

  if (to === "countdown") {
    await lockWinner(roundId);
  }

  let computeResult: Awaited<ReturnType<typeof runCompute>> | null = null;
  if (to === "compute") {
    computeResult = await runCompute(roundId);
  }

  if (to === "reveal" && round.magnitude == null) {
    // Ensure compute ran (in case reveal job races); compute should have set magnitude
    const refreshed = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
    if (refreshed[0] && refreshed[0].magnitude == null) {
      computeResult = await runCompute(roundId);
    }
  }

  if (to === "aftershocks") {
    const mag =
      computeResult?.magnitude ??
      (
        await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1)
      )[0]?.magnitude ??
      0;
    if (mag >= CONFIG.magnitude.aftershockMinMagnitude) {
      await maybeScheduleAftershocks(roundId, mag);
    }
  }

  const patch: Partial<typeof rounds.$inferInsert> = { status: to };
  if (to === "settled") patch.settledAt = new Date();
  if (to === "reveal") {
    await db
      .update(shakes)
      .set({ revealedAt: new Date() })
      .where(eq(shakes.roundId, roundId));
  }

  const [updated] = await db
    .update(rounds)
    .set(patch)
    .where(and(eq(rounds.id, roundId), eq(rounds.status, from)))
    .returning();

  if (!updated) {
    // Lost race — re-read
    const [again] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
    return { skipped: true as const, reason: "race", round: again! };
  }

  await publishRoundStatus({
    id: updated.id,
    status: updated.status,
    dayKey: updated.dayKey,
  });

  if (to === "shake") {
    void broadcastPush("shake_starting", { roundId: updated.id }).catch(
      (err) => console.warn("[@stw/worker] shake push", err),
    );
  }

  if (to === "reveal") {
    await publishQuakeReveal(updated.id);
    await awardMainCharacter(updated.id);
    const openedRaid = await openFameRaidIfNeeded();
    await settleExpiredFameRaids();

    // Mega Shake finale → Big Bang rollover or overtime survive
    const mag =
      computeResult?.magnitude ??
      updated.magnitude ??
      (
        await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1)
      )[0]?.magnitude;
    if (mag != null && (await roundWasMega(roundId))) {
      await runSeasonRollover({ roundId, magnitude: mag });
    }

    void broadcastPush("reveal", {
      roundId: updated.id,
      magnitude: mag ?? null,
    }).catch((err) => console.warn("[@stw/worker] reveal push", err));

    if (openedRaid) {
      void notifyRaidPush().catch((err) =>
        console.warn("[@stw/worker] raid push", err),
      );
    }
  }

  if (to === "settled") {
    const [shakeRow] = await db
      .select({ id: shakes.id })
      .from(shakes)
      .where(eq(shakes.roundId, roundId))
      .orderBy(desc(shakes.createdAt))
      .limit(1);
    if (shakeRow) {
      await db
        .update(aftershocks)
        .set({ status: "settled" })
        .where(
          and(
            eq(aftershocks.parentShakeId, shakeRow.id),
            sql`${aftershocks.status} in ('scheduled', 'active')`,
          ),
        );
    }
    await bumpSeasonDayIndex();
    try {
      const { applyFadeAwayGhosts } = await import("./ghost.js");
      await applyFadeAwayGhosts();
    } catch (err) {
      console.warn("[@stw/worker] fade-away ghost sync", err);
    }
    void notifyGhostWarnings().catch((err) =>
      console.warn("[@stw/worker] ghost push", err),
    );
  }

  return { skipped: false as const, round: updated, computeResult };
}

async function roundWasMega(roundId: string): Promise<boolean> {
  const db = getDb();
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
  if (!round?.winningOptionId) return false;
  const [opt] = await db
    .select()
    .from(roundOptions)
    .where(eq(roundOptions.id, round.winningOptionId))
    .limit(1);
  if (!opt) return false;
  const [task] = await db
    .select()
    .from(tasks)
    .where(eq(tasks.id, opt.taskId))
    .limit(1);
  return task?.pool === "mega";
}

async function getOrCreateActiveSeason() {
  const db = getDb();
  const existing = await getActiveSeasonRow();
  if (existing) return existing;
  const now = new Date();
  const ends = new Date(
    now.getTime() + CONFIG.seasons.lengthDays * 24 * 60 * 60_000,
  );
  const [created] = await db
    .insert(seasons)
    .values({
      number: 1,
      name: "Season 1",
      startsAt: now,
      endsAt: ends,
      status: "active",
      planetSeed: `s1-${now.toISOString().slice(0, 10)}`,
      megaAttempts: 0,
      dayIndex: 1,
    })
    .returning();
  return created!;
}

async function openFameRaidIfNeeded(): Promise<boolean> {
  const db = getDb();
  const season = await getOrCreateActiveSeason();
  const now = new Date();
  const [open] = await db
    .select()
    .from(raids)
    .where(
      and(
        eq(raids.seasonId, season.id),
        eq(raids.kind, "fame"),
        eq(raids.status, "open"),
        gt(raids.endsAt, now),
      ),
    )
    .limit(1);
  if (open) return false;

  const ends = new Date(now.getTime() + CONFIG.raids.durationMs);
  await db.insert(raids).values({
    seasonId: season.id,
    kind: "fame",
    status: "open",
    startsAt: now,
    endsAt: ends,
  });
  return true;
}

/** Settle expired in-game fame raids: higher meter wins team fame bonus. */
async function settleExpiredFameRaids() {
  const db = getDb();
  const now = new Date();
  const expired = await db
    .select()
    .from(raids)
    .where(
      and(
        eq(raids.kind, "fame"),
        eq(raids.status, "open"),
        lte(raids.endsAt, now),
      ),
    );

  for (const raid of expired) {
    const meters = await db
      .select({
        kind: raidActions.kind,
        power: sql<number>`coalesce(sum(${raidActions.power}), 0)::int`,
      })
      .from(raidActions)
      .where(eq(raidActions.raidId, raid.id))
      .groupBy(raidActions.kind);

    const attack = Number(meters.find((m) => m.kind === "attack")?.power ?? 0);
    const defend = Number(meters.find((m) => m.kind === "defend")?.power ?? 0);
    const boost = Number(meters.find((m) => m.kind === "boost")?.power ?? 0);
    const heroPower = defend + boost;
    const winnerTeam =
      attack === heroPower ? null : attack > heroPower ? "villain" : "hero";

    await db
      .update(raids)
      .set({ status: "settled", winnerTeam })
      .where(eq(raids.id, raid.id));

    if (!winnerTeam || !raid.seasonId) continue;

    const winners = await db
      .select({ userId: raidActions.userId })
      .from(raidActions)
      .where(and(eq(raidActions.raidId, raid.id), eq(raidActions.team, winnerTeam)))
      .groupBy(raidActions.userId);

    for (const w of winners) {
      try {
        await applyFameDelta(db, {
          userId: w.userId,
          delta: CONFIG.fame.raidWinBonus,
          reason: "raid_win",
          seasonId: raid.seasonId,
          refType: "raid",
          refId: raid.id,
        });
      } catch (err) {
        console.warn("[@stw/worker] raid win fame failed", err);
      }
    }
  }
}

/** Pick Main Character for 24h spotlight (top swinger → task creator → first did-it). */
async function awardMainCharacter(roundId: string) {
  const db = getDb();
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
  if (!round) return;

  let mcUserId: string | null = null;
  let reason = "reveal";

  if (round.winningOptionId) {
    const topSwingers = await db
      .select({
        userId: swings.userId,
        spent: sql<number>`coalesce(sum(${swings.orbsSpent}), 0)::int`,
      })
      .from(swings)
      .where(
        and(eq(swings.roundId, roundId), eq(swings.optionId, round.winningOptionId)),
      )
      .groupBy(swings.userId)
      .orderBy(desc(sql`sum(${swings.orbsSpent})`))
      .limit(1);
    if (topSwingers[0]?.userId) {
      mcUserId = topSwingers[0].userId;
      reason = "top_swinger";
    }

    if (!mcUserId) {
      const [opt] = await db
        .select({ taskId: roundOptions.taskId })
        .from(roundOptions)
        .where(eq(roundOptions.id, round.winningOptionId))
        .limit(1);
      if (opt) {
        const [task] = await db
          .select({ createdBy: tasks.createdBy })
          .from(tasks)
          .where(eq(tasks.id, opt.taskId))
          .limit(1);
        if (task?.createdBy) {
          mcUserId = task.createdBy;
          reason = "task_creator";
        }
      }
    }
  }

  if (!mcUserId) {
    const [part] = await db
      .select({ userId: participations.userId })
      .from(participations)
      .where(
        and(
          eq(participations.roundId, roundId),
          sql`${participations.didItAt} is not null`,
        ),
      )
      .orderBy(asc(participations.didItAt))
      .limit(1);
    if (part) {
      mcUserId = part.userId;
      reason = "first_did_it";
    }
  }

  if (!mcUserId) return;

  const now = new Date();
  const ends = new Date(
    now.getTime() + CONFIG.spotlight.durationHours * 60 * 60_000,
  );

  // End any overlapping active spotlights
  await db
    .update(spotlights)
    .set({ endsAt: now })
    .where(and(lte(spotlights.startsAt, now), gt(spotlights.endsAt, now)));

  await db.insert(spotlights).values({
    userId: mcUserId,
    startsAt: now,
    endsAt: ends,
    reason: `${reason}:${round.dayKey}`,
  });

  try {
    await applyOrbDelta(db, {
      userId: mcUserId,
      delta: CONFIG.orbs.mcBonus,
      reason: "mc_bonus",
      refType: "round",
      refId: roundId,
    });
  } catch (err) {
    console.warn("[@stw/worker] mc orb bonus failed", err);
  }

  try {
    const season = await getOrCreateActiveSeason();
    await applyFameDelta(db, {
      userId: mcUserId,
      delta: CONFIG.fame.mcBonus,
      reason: "mc_bonus",
      seasonId: season.id,
      refType: "round",
      refId: roundId,
    });
  } catch (err) {
    console.warn("[@stw/worker] mc fame bonus failed", err);
  }

  const redis = getBusRedis();
  if (redis) {
    const evt: StwBusEvent = {
      type: "spotlight.awarded",
      userId: mcUserId,
      roundId,
      reason,
      endsAt: ends.toISOString(),
    };
    await redis.publish(STW_EVENTS_CHANNEL, JSON.stringify(evt));
  }
}

async function publishQuakeReveal(roundId: string) {
  const redis = getBusRedis();
  if (!redis) return;
  const db = getDb();
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
  if (!round?.magnitude) return;

  const [shake] = await db
    .select()
    .from(shakes)
    .where(eq(shakes.roundId, roundId))
    .orderBy(desc(shakes.createdAt))
    .limit(1);

  let city: { name: string; lat: number; lng: number } | null = null;
  if (round.epicenterCityId) {
    const [c] = await db
      .select()
      .from(cities)
      .where(eq(cities.id, round.epicenterCityId))
      .limit(1);
    if (c) city = { name: c.name, lat: c.lat, lng: c.lng };
  }

  const payload = buildQuakeFx({
    roundId: round.id,
    dayKey: round.dayKey,
    magnitude: round.magnitude,
    title: round.title ?? quakeTitle(round.magnitude, city?.name),
    epicenterCityId: round.epicenterCityId,
    pEff: shake?.pEff ?? 0,
    impact: shake?.impact ?? 0,
    city,
  });

  const evt: StwBusEvent = { type: "quake.reveal", payload };
  await redis.publish(STW_EVENTS_CHANNEL, JSON.stringify(evt));
}
