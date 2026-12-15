import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  CONFIG,
  SeasonJoinSchema,
  type Team,
} from "@stw/shared";
import {
  fameEvents,
  seasonMemberships,
  users,
} from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { ensureActiveSeason, getOpenFameRaid } from "@/lib/season";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  const db = getDb();
  const season = await ensureActiveSeason();

  const counts = await db
    .select({
      team: seasonMemberships.team,
      count: sql<number>`count(*)::int`,
      fame: sql<number>`coalesce(sum(${seasonMemberships.fame}), 0)::int`,
    })
    .from(seasonMemberships)
    .where(eq(seasonMemberships.seasonId, season.id))
    .groupBy(seasonMemberships.team);

  const leaders = await db
    .select({
      userId: seasonMemberships.userId,
      team: seasonMemberships.team,
      fame: seasonMemberships.fame,
      handle: users.handle,
      name: users.name,
    })
    .from(seasonMemberships)
    .leftJoin(users, eq(users.id, seasonMemberships.userId))
    .where(eq(seasonMemberships.seasonId, season.id))
    .orderBy(desc(seasonMemberships.fame))
    .limit(15);

  let me: {
    team: string;
    fame: number;
    userFame: number;
  } | null = null;

  if (session?.user?.id) {
    const [mem] = await db
      .select()
      .from(seasonMemberships)
      .where(
        and(
          eq(seasonMemberships.seasonId, season.id),
          eq(seasonMemberships.userId, session.user.id),
        ),
      )
      .limit(1);
    const [u] = await db
      .select({ fame: users.fame })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
    if (mem) {
      me = { team: mem.team, fame: mem.fame, userFame: u?.fame ?? 0 };
    }
  }

  const raid = await getOpenFameRaid(season.id);

  const recentFame = session?.user?.id
    ? await db
        .select({
          id: fameEvents.id,
          delta: fameEvents.delta,
          reason: fameEvents.reason,
          createdAt: fameEvents.createdAt,
        })
        .from(fameEvents)
        .where(eq(fameEvents.userId, session.user.id))
        .orderBy(desc(fameEvents.createdAt))
        .limit(12)
    : [];

  return NextResponse.json({
    serverTime: Date.now(),
    season: {
      id: season.id,
      number: season.number,
      name: season.name,
      status: season.status,
      startsAt: season.startsAt.toISOString(),
      endsAt: season.endsAt?.toISOString() ?? null,
    },
    teams: {
      hero: {
        count: Number(counts.find((c) => c.team === "hero")?.count ?? 0),
        fame: Number(counts.find((c) => c.team === "hero")?.fame ?? 0),
      },
      villain: {
        count: Number(counts.find((c) => c.team === "villain")?.count ?? 0),
        fame: Number(counts.find((c) => c.team === "villain")?.fame ?? 0),
      },
    },
    leaders: leaders.map((l) => ({
      userId: l.userId,
      team: l.team,
      fame: l.fame,
      handle: l.handle,
      name: l.name,
    })),
    me,
    raid: raid
      ? {
          id: raid.id,
          status: raid.status,
          startsAt: raid.startsAt?.toISOString() ?? null,
          endsAt: raid.endsAt?.toISOString() ?? null,
        }
      : null,
    recentFame: recentFame.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    config: {
      lengthDays: CONFIG.seasons.lengthDays,
      raidActOrbCost: CONFIG.raids.actOrbCost,
      fame: CONFIG.fame,
    },
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "season", session.user.id);
  if (limited) return limited;

  const body = SeasonJoinSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const season = await ensureActiveSeason();
  const team = body.data.team as Team;

  try {
    const [mem] = await db
      .insert(seasonMemberships)
      .values({
        seasonId: season.id,
        userId: session.user.id,
        team,
      })
      .onConflictDoNothing()
      .returning();

    if (!mem) {
      const [existing] = await db
        .select()
        .from(seasonMemberships)
        .where(
          and(
            eq(seasonMemberships.seasonId, season.id),
            eq(seasonMemberships.userId, session.user.id),
          ),
        )
        .limit(1);
      return NextResponse.json({
        ok: true,
        alreadyJoined: true,
        membership: existing
          ? { team: existing.team, fame: existing.fame }
          : null,
      });
    }

    await db
      .update(users)
      .set({ team, updatedAt: new Date() })
      .where(eq(users.id, session.user.id));

    return NextResponse.json({
      ok: true,
      alreadyJoined: false,
      membership: { team: mem.team, fame: mem.fame },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.toLowerCase().includes("unique")) {
      return NextResponse.json({ error: "Already joined" }, { status: 409 });
    }
    throw err;
  }
}
