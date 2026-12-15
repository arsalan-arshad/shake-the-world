import { NextResponse } from "next/server";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { bosses, bossHits, cities, slopZones } from "@stw/db";
import { CONFIG } from "@stw/shared";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const [boss] = await db
    .select()
    .from(bosses)
    .orderBy(desc(bosses.createdAt))
    .limit(1);

  const now = new Date();
  const slop = await db
    .select({
      id: slopZones.id,
      cityId: slopZones.cityId,
      cityName: cities.name,
      orbEarnPenalty: slopZones.orbEarnPenalty,
      endsAt: slopZones.endsAt,
    })
    .from(slopZones)
    .leftJoin(cities, eq(slopZones.cityId, cities.id))
    .where(
      and(
        isNull(slopZones.clearedAt),
        or(isNull(slopZones.endsAt), gt(slopZones.endsAt, now)),
      ),
    );

  let recentHits: Array<{ damage: number; createdAt: string }> = [];
  if (boss) {
    const hits = await db
      .select({
        damage: bossHits.damage,
        createdAt: bossHits.createdAt,
      })
      .from(bossHits)
      .where(eq(bossHits.bossId, boss.id))
      .orderBy(desc(bossHits.createdAt))
      .limit(8);
    recentHits = hits.map((h) => ({
      damage: h.damage,
      createdAt: h.createdAt.toISOString(),
    }));
  }

  const slopMask =
    slop.length === 0
      ? 0
      : Math.min(1, slop.length / Math.max(1, CONFIG.boss.slopCityCount));

  return NextResponse.json({
    serverTime: Date.now(),
    boss: boss
      ? {
          id: boss.id,
          name: boss.name,
          hp: boss.hp,
          maxHp: boss.maxHp,
          status: boss.status,
          weekKey: boss.weekKey,
          weekIndex: boss.weekIndex,
          hpRatio: boss.maxHp > 0 ? boss.hp / boss.maxHp : 0,
        }
      : null,
    slop: slop.map((s) => ({
      id: s.id,
      cityId: s.cityId,
      cityName: s.cityName,
      orbEarnPenalty: s.orbEarnPenalty,
      endsAt: s.endsAt?.toISOString() ?? null,
    })),
    graphics: {
      slopMask,
    },
    recentHits,
    config: {
      slopOrbPenalty: CONFIG.boss.slopOrbPenalty,
      name: CONFIG.boss.name,
    },
  });
}
