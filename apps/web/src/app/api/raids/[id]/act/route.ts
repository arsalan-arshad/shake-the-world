import { NextResponse } from "next/server";
import { and, eq, gt, sql } from "drizzle-orm";
import {
  CONFIG,
  RaidActSchema,
  raidActAllowedForTeam,
  isUuid,
  type Team,
} from "@stw/shared";
import {
  applyFameDelta,
  applyOrbDelta,
  OrbError,
  raidActions,
  raids,
  seasonMemberships,
} from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { assertNotGhost, GhostError } from "@/lib/ghost";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "raid", session.user.id);
  if (limited) return limited;

  try {
    await assertNotGhost(session.user.id);
  } catch (e) {
    if (e instanceof GhostError) {
      return NextResponse.json(
        { error: e.message, code: e.code },
        { status: e.status },
      );
    }
    throw e;
  }

  const { id: raidId } = await ctx.params;
  if (!isUuid(raidId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const body = RaidActSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [raid] = await db.select().from(raids).where(eq(raids.id, raidId)).limit(1);
  if (!raid) {
    return NextResponse.json({ error: "Raid not found" }, { status: 404 });
  }
  if (raid.kind !== "fame") {
    return NextResponse.json(
      { error: "Not an in-game fame raid" },
      { status: 409 },
    );
  }
  if (raid.status !== "open") {
    return NextResponse.json({ error: `Raid is ${raid.status}` }, { status: 409 });
  }
  const now = Date.now();
  if (raid.endsAt && raid.endsAt.getTime() <= now) {
    return NextResponse.json({ error: "Raid ended" }, { status: 409 });
  }
  if (!raid.seasonId) {
    return NextResponse.json({ error: "Raid missing season" }, { status: 409 });
  }

  const [mem] = await db
    .select()
    .from(seasonMemberships)
    .where(
      and(
        eq(seasonMemberships.seasonId, raid.seasonId),
        eq(seasonMemberships.userId, session.user.id),
      ),
    )
    .limit(1);
  if (!mem) {
    return NextResponse.json(
      { error: "Join a season team first", code: "no_team" },
      { status: 403 },
    );
  }

  const team = mem.team as Team;
  if (!raidActAllowedForTeam(team, body.data.kind)) {
    return NextResponse.json(
      {
        error:
          team === "villain"
            ? "Villains can only attack"
            : "Heroes can only defend or boost",
      },
      { status: 403 },
    );
  }

  const minuteAgo = new Date(now - 60_000);
  const recent = await db
    .select({ id: raidActions.id })
    .from(raidActions)
    .where(
      and(
        eq(raidActions.raidId, raidId),
        eq(raidActions.userId, session.user.id),
        gt(raidActions.createdAt, minuteAgo),
      ),
    );
  if (recent.length >= CONFIG.raids.actsPerMinute) {
    return NextResponse.json({ error: "Rate limit", code: "rate_limit" }, { status: 429 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const { balance } = await applyOrbDelta(tx, {
        userId: session.user.id,
        delta: -CONFIG.raids.actOrbCost,
        reason: "raid_act",
        refType: "raid",
        refId: raidId,
      });

      await tx.insert(raidActions).values({
        raidId,
        userId: session.user.id,
        team,
        kind: body.data.kind,
        power: CONFIG.raids.actPower,
      });

      const { fame } = await applyFameDelta(tx, {
        userId: session.user.id,
        delta: CONFIG.fame.raidAct,
        reason: "raid_act",
        seasonId: raid.seasonId,
        refType: "raid_action",
        refId: `${raidId}:${Date.now()}`,
      });

      return { balance, fame };
    });

    const meters = await db
      .select({
        kind: raidActions.kind,
        power: sql<number>`coalesce(sum(${raidActions.power}), 0)::int`,
      })
      .from(raidActions)
      .where(eq(raidActions.raidId, raidId))
      .groupBy(raidActions.kind);

    const attack = Number(meters.find((r) => r.kind === "attack")?.power ?? 0);
    const defend = Number(meters.find((r) => r.kind === "defend")?.power ?? 0);
    const boost = Number(meters.find((r) => r.kind === "boost")?.power ?? 0);

    return NextResponse.json({
      ok: true,
      kind: body.data.kind,
      balance: result.balance,
      fame: result.fame,
      meters: { attack, defend, boost, heroPower: defend + boost },
    });
  } catch (err) {
    if (err instanceof OrbError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.code === "insufficient" ? 402 : 400 },
      );
    }
    throw err;
  }
}
