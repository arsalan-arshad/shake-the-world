import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  cityParticipationCounts,
  getActiveShakeRound,
  getWinningTask,
} from "@/lib/proof-service";
import { getDb } from "@/lib/db";
import { proofs, raidRounds, realWorldTargets, tasks } from "@stw/db";
import { and, eq, sql } from "drizzle-orm";
import { getUserTeam, isRealWorldRaidEnabled } from "@/lib/real-world";
import { invalidRoundIdResponse } from "@/lib/round-id";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const invalid = invalidRoundIdResponse(id);
  if (invalid) return invalid;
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

  let realWorld: {
    enabled: boolean;
    team: string | null;
    instruction: string | null;
    targetHandle: string | null;
    publicUrl: string | null;
    disclaimer: string;
  } | null = null;

  if (winning) {
    const [taskRow] = await db
      .select({ pool: tasks.pool })
      .from(tasks)
      .where(eq(tasks.id, winning.taskId))
      .limit(1);
    if (taskRow?.pool === "raid") {
      const enabled = await isRealWorldRaidEnabled();
      const team = session?.user?.id
        ? await getUserTeam(session.user.id)
        : null;
      const [rr] = await db
        .select()
        .from(raidRounds)
        .where(eq(raidRounds.roundId, round.id))
        .limit(1);
      let targetHandle: string | null = null;
      let publicUrl: string | null = null;
      if (rr?.targetId) {
        const followId =
          team === "hero" && rr.counterTargetId
            ? rr.counterTargetId
            : rr.targetId;
        const [tgt] = await db
          .select()
          .from(realWorldTargets)
          .where(eq(realWorldTargets.id, followId))
          .limit(1);
        targetHandle = tgt?.handle ?? null;
        publicUrl = tgt?.publicUrl ?? null;
      }
      const instruction = !enabled
        ? "Kill switch on — this Unfollow Raid is paused."
        : team === "villain"
          ? `Unfollow @${targetHandle ?? "target"} manually on their public profile. No comments or DMs.`
          : team === "hero"
            ? `Counter Shake: follow @${targetHandle ?? "target"} manually on their public profile.`
            : "Join a season team to get side-specific Unfollow Raid instructions.";
      realWorld = {
        enabled,
        team,
        instruction,
        targetHandle,
        publicUrl:
          round.status === "shake" || round.status === "proof"
            ? publicUrl
            : null,
        disclaimer:
          "Follower deltas are indicative, not proof of attribution.",
      };
    }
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
    realWorld,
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
