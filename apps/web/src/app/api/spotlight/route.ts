import { NextResponse } from "next/server";
import { and, desc, eq, gt, lte } from "drizzle-orm";
import {
  applyOrbDelta,
  fanWall,
  OrbError,
  spotlights,
  users,
} from "@stw/db";
import { CONFIG, FanWallInputSchema } from "@stw/shared";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { assertNotGhost, GhostError } from "@/lib/ghost";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const now = new Date();
  const [active] = await db
    .select({
      id: spotlights.id,
      userId: spotlights.userId,
      startsAt: spotlights.startsAt,
      endsAt: spotlights.endsAt,
      reason: spotlights.reason,
      handle: users.handle,
      name: users.name,
      image: users.image,
      fame: users.fame,
    })
    .from(spotlights)
    .innerJoin(users, eq(users.id, spotlights.userId))
    .where(and(lte(spotlights.startsAt, now), gt(spotlights.endsAt, now)))
    .orderBy(desc(spotlights.startsAt))
    .limit(1);

  if (!active) {
    return NextResponse.json({
      serverTime: Date.now(),
      spotlight: null,
      fanWall: [],
      flags: {
        fanWall: await isFeatureEnabled("fan_wall"),
        heist: await isFeatureEnabled("heist"),
      },
    });
  }

  const wall = await db
    .select({
      id: fanWall.id,
      message: fanWall.message,
      createdAt: fanWall.createdAt,
      fromHandle: users.handle,
      fromName: users.name,
    })
    .from(fanWall)
    .leftJoin(users, eq(users.id, fanWall.fromUserId))
    .where(eq(fanWall.spotlightId, active.id))
    .orderBy(desc(fanWall.createdAt))
    .limit(50);

  return NextResponse.json({
    serverTime: Date.now(),
    spotlight: {
      id: active.id,
      userId: active.userId,
      handle: active.handle,
      name: active.name,
      image: active.image,
      fame: active.fame,
      reason: active.reason,
      startsAt: active.startsAt.toISOString(),
      endsAt: active.endsAt.toISOString(),
    },
    fanWall: wall.map((w) => ({
      id: w.id,
      message: w.message,
      fromHandle: w.fromHandle,
      fromName: w.fromName,
      createdAt: w.createdAt.toISOString(),
    })),
    flags: {
      fanWall: await isFeatureEnabled("fan_wall"),
      heist: await isFeatureEnabled("heist"),
    },
    config: {
      fanWallCost: CONFIG.orbs.fanWallCost,
      heistEntryCost: CONFIG.orbs.heistEntryCost,
      heistDurationMs: CONFIG.heist.durationMs,
      heistWinThreshold: CONFIG.heist.winThreshold,
    },
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "spotlight", session.user.id);
  if (limited) return limited;
  if (!(await isFeatureEnabled("fan_wall"))) {
    return NextResponse.json({ error: "Fan wall disabled", code: "flag_off" }, { status: 403 });
  }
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

  const body = FanWallInputSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const now = new Date();
  const [active] = await db
    .select()
    .from(spotlights)
    .where(and(lte(spotlights.startsAt, now), gt(spotlights.endsAt, now)))
    .orderBy(desc(spotlights.startsAt))
    .limit(1);
  if (!active) {
    return NextResponse.json({ error: "No active spotlight" }, { status: 404 });
  }

  const hourAgo = new Date(now.getTime() - 60 * 60_000);
  const recent = await db
    .select({ id: fanWall.id })
    .from(fanWall)
    .where(
      and(
        eq(fanWall.fromUserId, session.user.id),
        eq(fanWall.spotlightId, active.id),
        gt(fanWall.createdAt, hourAgo),
      ),
    );
  if (recent.length >= CONFIG.spotlight.fanWallPerHour) {
    return NextResponse.json({ error: "Fan wall rate limit", code: "rate_limit" }, { status: 429 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const { balance } = await applyOrbDelta(tx, {
        userId: session.user.id,
        delta: -CONFIG.orbs.fanWallCost,
        reason: "fan_wall",
        refType: "spotlight",
        refId: active.id,
      });
      const [row] = await tx
        .insert(fanWall)
        .values({
          spotlightId: active.id,
          fromUserId: session.user.id,
          message: body.data.message,
        })
        .returning();
      return { row: row!, balance };
    });

    return NextResponse.json({
      ok: true,
      entry: {
        id: result.row.id,
        message: result.row.message,
        createdAt: result.row.createdAt.toISOString(),
      },
      balance: result.balance,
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
