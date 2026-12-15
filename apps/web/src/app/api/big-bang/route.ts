import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  rounds,
  seasonRollovers,
  seasons,
  tasks,
  roundOptions,
} from "@stw/db";
import { CONFIG, computeStressBonus } from "@stw/shared";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "active"))
    .orderBy(desc(seasons.number))
    .limit(1);
  let current = season ?? null;
  if (!current) {
    const [overtime] = await db
      .select()
      .from(seasons)
      .where(eq(seasons.status, "overtime"))
      .orderBy(desc(seasons.number))
      .limit(1);
    current = overtime ?? null;
  }

  const [latestRollover] = await db
    .select()
    .from(seasonRollovers)
    .orderBy(desc(seasonRollovers.createdAt))
    .limit(1);

  // Latest mega round if any
  const [megaOpt] = await db
    .select({
      roundId: rounds.id,
      magnitude: rounds.magnitude,
      status: rounds.status,
      dayKey: rounds.dayKey,
      title: rounds.title,
    })
    .from(rounds)
    .innerJoin(roundOptions, eq(roundOptions.roundId, rounds.id))
    .innerJoin(tasks, eq(tasks.id, roundOptions.taskId))
    .where(eq(tasks.pool, "mega"))
    .orderBy(desc(rounds.scheduledAt))
    .limit(1);

  const bonus = computeStressBonus({
    meanSeasonMagnitude: 0,
    overtimeAttempts: current?.megaAttempts ?? 0,
  });

  return NextResponse.json({
    serverTime: Date.now(),
    season: current
      ? {
          id: current.id,
          number: current.number,
          name: current.name,
          status: current.status,
          dayIndex: current.dayIndex,
          megaAttempts: current.megaAttempts,
          planetSeed: current.planetSeed,
        }
      : null,
    mega: megaOpt
      ? {
          roundId: megaOpt.roundId,
          magnitude: megaOpt.magnitude,
          status: megaOpt.status,
          dayKey: megaOpt.dayKey,
          title: megaOpt.title,
        }
      : null,
    latestRollover: latestRollover
      ? {
          fromSeasonId: latestRollover.fromSeasonId,
          toSeasonId: latestRollover.toSeasonId,
          magnitude: latestRollover.magnitude,
          bigBang: latestRollover.bigBang,
          planetSeed: latestRollover.planetSeed,
          createdAt: latestRollover.createdAt.toISOString(),
        }
      : null,
    stressBonusPreview: bonus,
    config: {
      dayIndex: CONFIG.mega.dayIndex,
      bigBangThreshold: CONFIG.mega.bigBangThreshold,
      overtimeBonusStep: CONFIG.mega.overtimeBonusStep,
      bonusCap: CONFIG.mega.bonusCap,
      durationMs: CONFIG.bigBang.durationMs,
      shardsLow: CONFIG.bigBang.shardsLow,
      orbCarryFraction: CONFIG.seasons.orbCarryFraction,
    },
  });
}
