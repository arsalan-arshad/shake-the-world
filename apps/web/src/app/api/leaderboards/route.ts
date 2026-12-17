import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import {
  cities,
  rounds,
  seasonMemberships,
  shakes,
  users,
} from "@stw/db";
import { quakeTitle } from "@stw/shared";
import { getDb } from "@/lib/db";
import { ensureActiveSeason } from "@/lib/season";

export const dynamic = "force-dynamic";

/**
 * GDD leaderboards: cities (epicenter wins), teams, players by Fame,
 * and recent shake history.
 */
export async function GET() {
  const db = getDb();
  const season = await ensureActiveSeason();

  const cityRows = await db
    .select({
      id: cities.id,
      name: cities.name,
      slug: cities.slug,
      countryCode: cities.countryCode,
      epicenterWins: sql<number>`count(${shakes.id})::int`,
      peakMagnitude: sql<number | null>`max(${shakes.magnitude})`,
    })
    .from(cities)
    .leftJoin(shakes, eq(shakes.epicenterCityId, cities.id))
    .where(eq(cities.active, true))
    .groupBy(cities.id)
    .orderBy(
      desc(sql`count(${shakes.id})`),
      desc(sql`max(${shakes.magnitude})`),
      cities.name,
    );

  const teamRows = await db
    .select({
      team: seasonMemberships.team,
      count: sql<number>`count(*)::int`,
      fame: sql<number>`coalesce(sum(${seasonMemberships.fame}), 0)::int`,
    })
    .from(seasonMemberships)
    .where(eq(seasonMemberships.seasonId, season.id))
    .groupBy(seasonMemberships.team);

  const players = await db
    .select({
      userId: seasonMemberships.userId,
      team: seasonMemberships.team,
      fame: seasonMemberships.fame,
      handle: users.handle,
      name: users.name,
      isGhost: users.isGhost,
    })
    .from(seasonMemberships)
    .leftJoin(users, eq(users.id, seasonMemberships.userId))
    .where(eq(seasonMemberships.seasonId, season.id))
    .orderBy(desc(seasonMemberships.fame))
    .limit(25);

  const history = await db
    .select({
      roundId: rounds.id,
      dayKey: rounds.dayKey,
      title: rounds.title,
      magnitude: rounds.magnitude,
      createdAt: shakes.createdAt,
      cityName: cities.name,
    })
    .from(shakes)
    .innerJoin(rounds, eq(rounds.id, shakes.roundId))
    .leftJoin(cities, eq(cities.id, shakes.epicenterCityId))
    .orderBy(desc(shakes.createdAt))
    .limit(15);

  return NextResponse.json({
    serverTime: Date.now(),
    season: {
      id: season.id,
      number: season.number,
      name: season.name,
      status: season.status,
    },
    cities: cityRows.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      countryCode: c.countryCode,
      epicenterWins: Number(c.epicenterWins ?? 0),
      peakMagnitude:
        c.peakMagnitude == null ? null : Number(c.peakMagnitude),
    })),
    teams: {
      hero: {
        count: Number(teamRows.find((t) => t.team === "hero")?.count ?? 0),
        fame: Number(teamRows.find((t) => t.team === "hero")?.fame ?? 0),
      },
      villain: {
        count: Number(
          teamRows.find((t) => t.team === "villain")?.count ?? 0,
        ),
        fame: Number(
          teamRows.find((t) => t.team === "villain")?.fame ?? 0,
        ),
      },
    },
    players: players.map((p) => ({
      userId: p.userId,
      team: p.team,
      fame: p.fame,
      handle: p.handle,
      name: p.name,
      isGhost: Boolean(p.isGhost),
    })),
    history: history.map((h) => ({
      roundId: h.roundId,
      dayKey: h.dayKey,
      magnitude: h.magnitude,
      title: h.title ?? quakeTitle(h.magnitude ?? 0, h.cityName),
      createdAt: h.createdAt.toISOString(),
      epicenter: h.cityName,
    })),
  });
}
