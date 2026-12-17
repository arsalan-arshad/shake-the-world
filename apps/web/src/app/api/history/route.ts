import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { cities, rounds, shakes } from "@stw/db";
import { quakeTitle } from "@stw/shared";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Recent revealed shakes for history + leaderboard tabs. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const limit = Math.min(
    50,
    Math.max(1, Number(url.searchParams.get("limit") ?? 20) || 20),
  );
  const db = getDb();

  const rows = await db
    .select({
      roundId: rounds.id,
      dayKey: rounds.dayKey,
      status: rounds.status,
      title: rounds.title,
      magnitude: rounds.magnitude,
      shakeId: shakes.id,
      pEff: shakes.pEff,
      impact: shakes.impact,
      revealedAt: shakes.revealedAt,
      createdAt: shakes.createdAt,
      cityId: cities.id,
      cityName: cities.name,
      citySlug: cities.slug,
    })
    .from(shakes)
    .innerJoin(rounds, eq(rounds.id, shakes.roundId))
    .leftJoin(cities, eq(cities.id, shakes.epicenterCityId))
    .orderBy(desc(shakes.createdAt))
    .limit(limit);

  return NextResponse.json({
    serverTime: Date.now(),
    shakes: rows.map((r) => ({
      roundId: r.roundId,
      shakeId: r.shakeId,
      dayKey: r.dayKey,
      status: r.status,
      magnitude: r.magnitude,
      title:
        r.title ??
        quakeTitle(r.magnitude ?? 0, r.cityName),
      pEff: r.pEff,
      impact: r.impact,
      revealedAt: r.revealedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      epicenter: r.cityId
        ? { id: r.cityId, name: r.cityName, slug: r.citySlug }
        : null,
    })),
  });
}
