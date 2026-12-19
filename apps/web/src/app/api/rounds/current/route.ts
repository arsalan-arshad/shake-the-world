import { NextResponse } from "next/server";
import { and, asc, eq, ne } from "drizzle-orm";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { roundOptions, rounds, tasks, votes } from "@stw/db";
import { CONFIG, pickCurrentRound } from "@stw/shared";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const serverTime = Date.now();
  const session = await auth();

  const openRounds = await db
    .select()
    .from(rounds)
    .where(ne(rounds.status, "settled"));
  const active = pickCurrentRound(openRounds);

  if (!active) {
    return NextResponse.json({
      serverTime,
      round: null,
      message: "No active round yet — worker will create one.",
      me: null,
      config: {
        swingWindowMinutes: CONFIG.voting.swingWindowMinutes,
        fogLastSeconds: CONFIG.voting.fogLastSeconds,
      },
    });
  }

  const options = await db
    .select({
      id: roundOptions.id,
      sortOrder: roundOptions.sortOrder,
      voteCount: roundOptions.voteCount,
      swingWeight: roundOptions.swingWeight,
      taskId: tasks.id,
      title: tasks.title,
      summary: tasks.summary,
      platform: tasks.platform,
      deepLink: tasks.deepLink,
    })
    .from(roundOptions)
    .innerJoin(tasks, eq(roundOptions.taskId, tasks.id))
    .where(eq(roundOptions.roundId, active.id))
    .orderBy(asc(roundOptions.sortOrder));

  const swingOpen =
    active.status === "voting" &&
    active.shakeStartsAt != null &&
    serverTime >=
      active.shakeStartsAt.getTime() -
        CONFIG.voting.swingWindowMinutes * 60_000;

  const fogActive =
    active.status === "voting" &&
    active.shakeStartsAt != null &&
    serverTime >=
      active.shakeStartsAt.getTime() - CONFIG.voting.fogLastSeconds * 1000;

  let myOptionId: string | null = null;
  if (session?.user?.id) {
    const [mine] = await db
      .select({ optionId: votes.optionId })
      .from(votes)
      .where(
        and(eq(votes.roundId, active.id), eq(votes.userId, session.user.id)),
      )
      .limit(1);
    myOptionId = mine?.optionId ?? null;
  }

  return NextResponse.json({
    serverTime,
    round: {
      id: active.id,
      dayKey: active.dayKey,
      status: active.status,
      winningOptionId: active.winningOptionId,
      magnitude: active.magnitude,
      title: active.title,
      scheduledAt: active.scheduledAt?.toISOString() ?? null,
      votingStartsAt: active.votingStartsAt?.toISOString() ?? null,
      shakeStartsAt: active.shakeStartsAt?.toISOString() ?? null,
      settledAt: active.settledAt?.toISOString() ?? null,
      swingOpen,
      fogActive,
      options: options.map((o) => ({
        id: o.id,
        sortOrder: o.sortOrder,
        voteCount: fogActive ? null : o.voteCount,
        swingWeight: fogActive ? null : o.swingWeight,
        task: {
          id: o.taskId,
          title: o.title,
          summary: o.summary,
          platform: o.platform,
          deepLink:
            active.status === "shake" || active.status === "proof"
              ? o.deepLink
              : null,
        },
      })),
    },
    me: session?.user?.id
      ? { optionId: myOptionId, userId: session.user.id }
      : null,
    config: {
      swingWindowMinutes: CONFIG.voting.swingWindowMinutes,
      fogLastSeconds: CONFIG.voting.fogLastSeconds,
    },
  });
}
