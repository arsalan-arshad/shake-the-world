import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireAgeGate } from "@/lib/age-gate";
import { getDb } from "@/lib/db";
import { creditFameOnce, creditOrbsOnce, roundOptions, rounds, votes } from "@stw/db";
import { CONFIG, VoteInputSchema } from "@stw/shared";
import { ensureActiveSeason } from "@/lib/season";
import { invalidRoundIdResponse } from "@/lib/round-id";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ageBlocked = await requireAgeGate(session.user.id);
  if (ageBlocked) return ageBlocked;

  const limited = await enforceRateLimit(req, "vote", session.user.id);
  if (limited) return limited;

  const { id: roundId } = await ctx.params;
  const invalid = invalidRoundIdResponse(roundId);
  if (invalid) return invalid;
  const body = VoteInputSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
  if (!round) {
    return NextResponse.json({ error: "Round not found" }, { status: 404 });
  }
  if (round.status !== "voting") {
    return NextResponse.json(
      { error: `Voting closed (status=${round.status})` },
      { status: 409 },
    );
  }

  const [option] = await db
    .select()
    .from(roundOptions)
    .where(
      and(eq(roundOptions.id, body.data.optionId), eq(roundOptions.roundId, roundId)),
    )
    .limit(1);
  if (!option) {
    return NextResponse.json({ error: "Option not in this round" }, { status: 400 });
  }

  const userId = session.user.id;
  let changed = false;

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(votes)
      .where(and(eq(votes.roundId, roundId), eq(votes.userId, userId)))
      .limit(1);

    if (!existing) {
      await tx.insert(votes).values({
        roundId,
        optionId: option.id,
        userId,
      });
      await tx
        .update(roundOptions)
        .set({ voteCount: sql`${roundOptions.voteCount} + 1` })
        .where(eq(roundOptions.id, option.id));
      return;
    }

    if (existing.optionId === option.id) {
      // Idempotent re-vote on the same option — no tally change.
      return;
    }

    changed = true;
    await tx
      .update(votes)
      .set({ optionId: option.id })
      .where(eq(votes.id, existing.id));
    await tx
      .update(roundOptions)
      .set({
        voteCount: sql`greatest(0, ${roundOptions.voteCount} - 1)`,
      })
      .where(eq(roundOptions.id, existing.optionId));
    await tx
      .update(roundOptions)
      .set({ voteCount: sql`${roundOptions.voteCount} + 1` })
      .where(eq(roundOptions.id, option.id));
  });

  const { applySlopOrbPenalty } = await import("@/lib/slop");
  const voteOrbs = await applySlopOrbPenalty(
    userId,
    CONFIG.orbs.voteReward,
  );
  // Orbs/fame once per round — changing vote does not re-credit.
  const orbs = await creditOrbsOnce(db, {
    userId,
    delta: voteOrbs,
    reason: "vote",
    refType: "round",
    refId: roundId,
  });

  const season = await ensureActiveSeason();
  const fame = await creditFameOnce(db, {
    userId,
    delta: CONFIG.fame.vote,
    reason: "vote",
    seasonId: season.id,
    refType: "round",
    refId: roundId,
  });

  return NextResponse.json({
    ok: true,
    roundId,
    optionId: option.id,
    changed,
    orbsCredited: orbs.credited ? CONFIG.orbs.voteReward : 0,
    balance: orbs.balance,
    fameCredited: fame.credited ? CONFIG.fame.vote : 0,
    fame: fame.fame,
  });
}
