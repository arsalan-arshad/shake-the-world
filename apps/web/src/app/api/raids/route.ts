import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { CONFIG } from "@stw/shared";
import { raidActions, raids } from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { ensureActiveSeason, getOpenFameRaid } from "@/lib/season";

export const dynamic = "force-dynamic";

async function metersForRaid(raidId: string) {
  const db = getDb();
  const rows = await db
    .select({
      kind: raidActions.kind,
      power: sql<number>`coalesce(sum(${raidActions.power}), 0)::int`,
    })
    .from(raidActions)
    .where(eq(raidActions.raidId, raidId))
    .groupBy(raidActions.kind);

  const attack = Number(rows.find((r) => r.kind === "attack")?.power ?? 0);
  const defend = Number(rows.find((r) => r.kind === "defend")?.power ?? 0);
  const boost = Number(rows.find((r) => r.kind === "boost")?.power ?? 0);
  return { attack, defend, boost, heroPower: defend + boost };
}

/** List / open the current in-game fame raid. */
export async function GET() {
  const season = await ensureActiveSeason();
  const raid = await getOpenFameRaid(season.id);

  return NextResponse.json({
    serverTime: Date.now(),
    seasonId: season.id,
    raid: raid
      ? {
          id: raid.id,
          kind: raid.kind,
          status: raid.status,
          startsAt: raid.startsAt?.toISOString() ?? null,
          endsAt: raid.endsAt?.toISOString() ?? null,
          winnerTeam: raid.winnerTeam,
          meters: await metersForRaid(raid.id),
        }
      : null,
    config: {
      actOrbCost: CONFIG.raids.actOrbCost,
      durationMs: CONFIG.raids.durationMs,
      actsPerMinute: CONFIG.raids.actsPerMinute,
    },
  });
}

/** Open a new in-game fame raid if none is active (auth required). */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "raid", session.user.id);
  if (limited) return limited;

  const db = getDb();
  const season = await ensureActiveSeason();
  const existing = await getOpenFameRaid(season.id);
  if (existing) {
    return NextResponse.json({
      ok: true,
      created: false,
      raid: {
        id: existing.id,
        endsAt: existing.endsAt?.toISOString() ?? null,
        meters: await metersForRaid(existing.id),
      },
    });
  }

  const now = new Date();
  const ends = new Date(now.getTime() + CONFIG.raids.durationMs);
  const [raid] = await db
    .insert(raids)
    .values({
      seasonId: season.id,
      kind: "fame",
      status: "open",
      startsAt: now,
      endsAt: ends,
    })
    .returning();

  return NextResponse.json({
    ok: true,
    created: true,
    raid: {
      id: raid!.id,
      endsAt: ends.toISOString(),
      meters: { attack: 0, defend: 0, boost: 0, heroPower: 0 },
    },
  });
}
