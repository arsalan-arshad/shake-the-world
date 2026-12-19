import { and, eq, sql } from "drizzle-orm";
import {
  CONFIG,
  effectiveTrustWeight,
  isNearDuplicatePhash,
  isUuid,
  type ProofKind,
  type ProofSubmit,
} from "@stw/shared";
import {
  creditFameOnce,
  creditOrbsOnce,
  featureFlags,
  participations,
  proofs,
  roundOptions,
  rounds,
  tasks,
} from "@stw/db";
import { getDb } from "@/lib/db";
import { touchLastActive } from "@/lib/ghost";
import { ensureActiveSeason } from "@/lib/season";

export async function getActiveShakeRound(roundId?: string) {
  const db = getDb();
  if (roundId) {
    if (!isUuid(roundId)) return null;
    const [r] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
    return r ?? null;
  }
  const [r] = await db
    .select()
    .from(rounds)
    .where(sql`${rounds.status} in ('shake', 'proof')`)
    .orderBy(sql`${rounds.scheduledAt} desc`)
    .limit(1);
  return r ?? null;
}

export async function getWinningTask(roundId: string) {
  const db = getDb();
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
  if (!round?.winningOptionId) return null;
  const [row] = await db
    .select({
      optionId: roundOptions.id,
      taskId: tasks.id,
      title: tasks.title,
      summary: tasks.summary,
      platform: tasks.platform,
      deepLink: tasks.deepLink,
    })
    .from(roundOptions)
    .innerJoin(tasks, eq(roundOptions.taskId, tasks.id))
    .where(eq(roundOptions.id, round.winningOptionId))
    .limit(1);
  return row ?? null;
}

export async function cityParticipationCounts(roundId: string) {
  const db = getDb();
  const rows = await db
    .select({
      cityId: participations.cityId,
      count: sql<number>`count(*)::int`,
    })
    .from(participations)
    .where(
      and(eq(participations.roundId, roundId), sql`${participations.didItAt} is not null`),
    )
    .groupBy(participations.cityId);
  return rows
    .filter((r) => r.cityId)
    .map((r) => ({ cityId: r.cityId as string, count: Number(r.count) }));
}

export async function markDidIt(opts: {
  roundId: string;
  userId: string;
  cityId?: string;
}) {
  const db = getDb();
  const round = await getActiveShakeRound(opts.roundId);
  if (!round) throw new ProofError("Round not found", 404);
  if (round.status !== "shake" && round.status !== "proof") {
    throw new ProofError(`Shake not open (status=${round.status})`, 409);
  }

  const lateJoin = round.status === "proof";
  const now = new Date();

  const [existing] = await db
    .select()
    .from(participations)
    .where(
      and(
        eq(participations.roundId, opts.roundId),
        eq(participations.userId, opts.userId),
      ),
    )
    .limit(1);

  if (existing?.didItAt) {
    await touchLastActive(opts.userId);
    return { participation: existing, created: false as const };
  }

  if (existing) {
    const [updated] = await db
      .update(participations)
      .set({
        didItAt: now,
        lateJoin,
        cityId: opts.cityId ?? existing.cityId,
      })
      .where(eq(participations.id, existing.id))
      .returning();
    return { participation: updated!, created: false as const };
  }

  const [created] = await db
    .insert(participations)
    .values({
      roundId: opts.roundId,
      userId: opts.userId,
      cityId: opts.cityId,
      didItAt: now,
      lateJoin,
    })
    .returning();
  return { participation: created!, created: true as const };
}

export async function submitProof(opts: {
  roundId: string;
  userId: string;
  input: ProofSubmit;
}) {
  const db = getDb();
  const round = await getActiveShakeRound(opts.roundId);
  if (!round) throw new ProofError("Round not found", 404);
  if (round.status !== "shake" && round.status !== "proof") {
    throw new ProofError(`Proof window closed (status=${round.status})`, 409);
  }

  if (opts.input.kind === "screenshot") {
    const [flag] = await db
      .select()
      .from(featureFlags)
      .where(eq(featureFlags.key, "uploads"))
      .limit(1);
    if (flag && !flag.enabled) {
      throw new ProofError("Screenshot uploads are disabled", 403);
    }
    if (!opts.input.storageKey) {
      throw new ProofError(
        "Screenshot requires storageKey from presigned upload",
        400,
        "storage_required",
      );
    }
    if (!opts.input.storageKey.startsWith(`proofs/`)) {
      throw new ProofError("Invalid storageKey", 400, "bad_storage_key");
    }
    if (!opts.input.storageKey.includes(`/${opts.userId}/`)) {
      throw new ProofError("storageKey does not match user", 403, "storage_user");
    }
    if (!opts.input.storageKey.includes(`/${opts.roundId}/`)) {
      throw new ProofError("storageKey does not match round", 403, "storage_round");
    }
  }

  // Ensure participation exists
  await markDidIt({ roundId: opts.roundId, userId: opts.userId });

  const late = round.status === "proof";
  const trustWeight = effectiveTrustWeight(opts.input.kind as ProofKind, late);

  // Exact sha256 dupe across round
  if (opts.input.sha256) {
    const [dupe] = await db
      .select()
      .from(proofs)
      .where(
        and(
          eq(proofs.roundId, opts.roundId),
          eq(proofs.sha256, opts.input.sha256.toLowerCase()),
        ),
      )
      .limit(1);
    if (dupe) {
      throw new ProofError("Duplicate screenshot (sha256)", 409, "dupe_sha256");
    }
  }

  // Near-dupe phash
  if (opts.input.phash) {
    const existing = await db
      .select({ id: proofs.id, phash: proofs.phash, userId: proofs.userId })
      .from(proofs)
      .where(and(eq(proofs.roundId, opts.roundId), sql`${proofs.phash} is not null`));
    for (const row of existing) {
      if (!row.phash) continue;
      if (
        isNearDuplicatePhash(
          opts.input.phash,
          row.phash,
          CONFIG.proof.phashDupeThreshold,
        )
      ) {
        throw new ProofError("Near-duplicate screenshot (phash)", 409, "dupe_phash");
      }
    }
  }

  // One proof per user per round (replace honour with stronger? — Phase 5: reject second)
  const [prior] = await db
    .select()
    .from(proofs)
    .where(and(eq(proofs.roundId, opts.roundId), eq(proofs.userId, opts.userId)))
    .limit(1);
  if (prior) {
    throw new ProofError("Already submitted proof for this round", 409, "already_proofed");
  }

  const spotCheckStatus =
    opts.input.kind === "screenshot" && Math.random() < CONFIG.proof.spotCheckRate
      ? "queued"
      : "none";

  const [row] = await db
    .insert(proofs)
    .values({
      roundId: opts.roundId,
      userId: opts.userId,
      kind: opts.input.kind,
      linkUrl: opts.input.linkUrl ?? null,
      sha256: opts.input.sha256?.toLowerCase() ?? null,
      phash: opts.input.phash?.toLowerCase() ?? null,
      storageKey: opts.input.storageKey ?? null,
      trustWeight,
      late,
      spotCheckStatus,
    })
    .returning();

  const { applySlopOrbPenalty } = await import("@/lib/slop");
  const orbDelta = await applySlopOrbPenalty(
    opts.userId,
    CONFIG.orbs.proofReward,
  );
  await creditOrbsOnce(db, {
    userId: opts.userId,
    delta: orbDelta,
    reason: "proof",
    refType: "round",
    refId: opts.roundId,
  });

  const season = await ensureActiveSeason();
  await creditFameOnce(db, {
    userId: opts.userId,
    delta: CONFIG.fame.proof,
    reason: "proof",
    seasonId: season.id,
    refType: "round",
    refId: opts.roundId,
  });

  await touchLastActive(opts.userId);

  return row!;
}

export class ProofError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}
