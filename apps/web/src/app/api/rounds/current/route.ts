import { NextResponse } from "next/server";
import { asc, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { roundOptions, rounds, tasks } from "@stw/db";
import { CONFIG } from "@stw/shared";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const serverTime = Date.now();

  const [active] = await db
    .select()
    .from(rounds)
    .where(ne(rounds.status, "settled"))
    .orderBy(desc(rounds.scheduledAt))
    .limit(1);

  if (!active) {
    return NextResponse.json({
      serverTime,
      round: null,
      message: "No active round yet — worker will create one.",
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
      options: options.map((o) => ({
        id: o.id,
        sortOrder: o.sortOrder,
        voteCount: o.voteCount,
        swingWeight: o.swingWeight,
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
    config: {
      swingWindowMinutes: CONFIG.voting.swingWindowMinutes,
      fogLastSeconds: CONFIG.voting.fogLastSeconds,
    },
  });
}
