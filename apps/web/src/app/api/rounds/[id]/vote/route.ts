import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { creditFameOnce, creditOrbsOnce, roundOptions, rounds, votes } from "@stw/db";
import { CONFIG, VoteInputSchema } from "@stw/shared";
import { ensureActiveSeason } from "@/lib/season";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "vote", session.user.id);
  if (limited) return limited;

  const { id: roundId } = await ctx.params;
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

  try {
    await db.transaction(async (tx) => {
      await tx.insert(votes).values({
        roundId,
        optionId: option.id,
        userId: session.user.id,
      });
      await tx
        .update(roundOptions)
        .set({ voteCount: sql`${roundOptions.voteCount} + 1` })
        .where(eq(roundOptions.id, option.id));
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("votes_round_user_uidx") || message.toLowerCase().includes("unique")) {
      return NextResponse.json({ error: "Already voted" }, { status: 409 });
    }
    throw err;
  }

  const { applySlopOrbPenalty } = await import("@/lib/slop");
  const voteOrbs = await applySlopOrbPenalty(
    session.user.id,
    CONFIG.orbs.voteReward,
  );
  const orbs = await creditOrbsOnce(db, {
    userId: session.user.id,
    delta: voteOrbs,
    reason: "vote",
    refType: "round",
    refId: roundId,
  });

  const season = await ensureActiveSeason();
  const fame = await creditFameOnce(db, {
    userId: session.user.id,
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
    orbsCredited: orbs.credited ? CONFIG.orbs.voteReward : 0,
    balance: orbs.balance,
    fameCredited: fame.credited ? CONFIG.fame.vote : 0,
    fame: fame.fame,
  });
}
