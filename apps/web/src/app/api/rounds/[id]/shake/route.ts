import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  cityParticipationCounts,
  getActiveShakeRound,
  getWinningTask,
} from "@/lib/proof-service";
import { getDb } from "@/lib/db";
import { proofs } from "@stw/db";
import { and, eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const session = await auth();
  const round = await getActiveShakeRound(id);
  if (!round) {
    return NextResponse.json({ error: "Round not found" }, { status: 404 });
  }

  const winning = await getWinningTask(round.id);
  const cities = await cityParticipationCounts(round.id);
  const db = getDb();
  const [proofStats] = await db
    .select({
      count: sql<number>`count(*)::int`,
      trustSum: sql<number>`coalesce(sum(${proofs.trustWeight}),0)`,
    })
    .from(proofs)
    .where(eq(proofs.roundId, round.id));

  let myProof = null;
  if (session?.user?.id) {
    const [p] = await db
      .select()
      .from(proofs)
      .where(and(eq(proofs.roundId, round.id), eq(proofs.userId, session.user.id)))
      .limit(1);
    myProof = p
      ? {
          id: p.id,
          kind: p.kind,
          trustWeight: p.trustWeight,
          late: p.late,
          spotCheckStatus: p.spotCheckStatus,
        }
      : null;
  }

  return NextResponse.json({
    serverTime: Date.now(),
    round: {
      id: round.id,
      dayKey: round.dayKey,
      status: round.status,
      shakeStartsAt: round.shakeStartsAt?.toISOString() ?? null,
      winningOptionId: round.winningOptionId,
    },
    task: winning
      ? {
          id: winning.taskId,
          title: winning.title,
          summary: winning.summary,
          platform: winning.platform,
          // Deep links only during shake/proof — never automate
          deepLink:
            round.status === "shake" || round.status === "proof"
              ? winning.deepLink
              : null,
        }
      : null,
    stats: {
      cityCounts: cities,
      proofCount: Number(proofStats?.count ?? 0),
      trustSum: Number(proofStats?.trustSum ?? 0),
    },
    me: {
      proof: myProof,
    },
  });
}
