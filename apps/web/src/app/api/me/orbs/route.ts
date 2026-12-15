import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { CONFIG } from "@stw/shared";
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

  // Soft daily login grant (idempotent per UTC day)
  const day = utcDayKey();
  await creditOrbsOnce(db, {
    userId,
    delta: CONFIG.orbs.dailyLogin,
    reason: "daily_login",
    refType: "day",
    refId: day,
  });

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

  return NextResponse.json({
    serverTime: Date.now(),
    balance: user?.orbBalance ?? 0,
    fame: user?.fame ?? 0,
    handle: user?.handle ?? null,
    config: {
      swingMin: CONFIG.orbs.swingMin,
      swingMax: CONFIG.orbs.swingMax,
      fanWallCost: CONFIG.orbs.fanWallCost,
      heistEntryCost: CONFIG.orbs.heistEntryCost,
    },
    ledger: ledger.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}
