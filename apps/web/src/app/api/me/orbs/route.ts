import { NextResponse } from "next/server";
import { and, desc, eq, gte } from "drizzle-orm";
import {
  CONFIG,
  computeLoginStreak,
  missionProgress,
} from "@stw/shared";
import { creditOrbsOnce, orbLedger, users } from "@stw/db";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function utcDayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const userId = session.user.id;
  const day = utcDayKey();

  // Soft daily login grant (idempotent per UTC day)
  await creditOrbsOnce(db, {
    userId,
    delta: CONFIG.orbs.dailyLogin,
    reason: "daily_login",
    refType: "day",
    refId: day,
  });

  // Login-day keys for streak (last ~60 days of daily_login refs)
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 60);
  const loginRows = await db
    .select({
      refId: orbLedger.refId,
      reason: orbLedger.reason,
      createdAt: orbLedger.createdAt,
    })
    .from(orbLedger)
    .where(
      and(
        eq(orbLedger.userId, userId),
        eq(orbLedger.reason, "daily_login"),
        gte(orbLedger.createdAt, since),
      ),
    );

  const loginDays = loginRows
    .map((r) => r.refId)
    .filter((id): id is string => Boolean(id));
  const streak = computeLoginStreak(loginDays, day);

  // Streak milestone bonuses (idempotent per milestone day count)
  let streakBonusCredited = 0;
  let lastMilestone: { days: number; reward: number } | null = null;
  for (const m of CONFIG.orbs.streakMilestones) {
    if (streak < m.days) break;
    const bonus = await creditOrbsOnce(db, {
      userId,
      delta: m.reward,
      reason: "streak_bonus",
      refType: "streak_days",
      refId: String(m.days),
    });
    if (bonus.credited) streakBonusCredited += m.reward;
    lastMilestone = m;
  }

  // Today's mission completions from ledger
  const dayStart = new Date(`${day}T00:00:00.000Z`);
  const todayLedger = await db
    .select({ reason: orbLedger.reason })
    .from(orbLedger)
    .where(
      and(eq(orbLedger.userId, userId), gte(orbLedger.createdAt, dayStart)),
    );
  const completedReasons = new Set(todayLedger.map((r) => r.reason));
  // daily_login always true after the grant above
  completedReasons.add("daily_login");
  const missions = missionProgress({ completedReasons });

  const [user] = await db
    .select({
      id: users.id,
      handle: users.handle,
      orbBalance: users.orbBalance,
      fame: users.fame,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const ledger = await db
    .select({
      id: orbLedger.id,
      delta: orbLedger.delta,
      reason: orbLedger.reason,
      refType: orbLedger.refType,
      refId: orbLedger.refId,
      createdAt: orbLedger.createdAt,
    })
    .from(orbLedger)
    .where(eq(orbLedger.userId, userId))
    .orderBy(desc(orbLedger.createdAt))
    .limit(30);

  const nextMilestone =
    CONFIG.orbs.streakMilestones.find((m) => streak < m.days) ?? null;

  return NextResponse.json({
    serverTime: Date.now(),
    balance: user?.orbBalance ?? 0,
    fame: user?.fame ?? 0,
    handle: user?.handle ?? null,
    streak: {
      current: streak,
      todayKey: day,
      bonusCredited: streakBonusCredited,
      lastMilestone,
      nextMilestone,
      milestones: CONFIG.orbs.streakMilestones,
    },
    missions,
    config: {
      swingMin: CONFIG.orbs.swingMin,
      swingMax: CONFIG.orbs.swingMax,
      fanWallCost: CONFIG.orbs.fanWallCost,
      heistEntryCost: CONFIG.orbs.heistEntryCost,
      dailyLogin: CONFIG.orbs.dailyLogin,
    },
    ledger: ledger.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}
