import { NextResponse } from "next/server";
import { and, desc, eq, gt, lte } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import {
  CONFIG,
  HeistSubmitSchema,
  heistSucceeded,
  replayStarCatcher,
} from "@stw/shared";
import {
  applyFameDelta,
  applyOrbDelta,
  heists,
  OrbError,
  spotlights,
  users,
} from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { ensureActiveSeason } from "@/lib/season";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const rows = await db
    .select({
      id: heists.id,
      status: heists.status,
      score: heists.score,
      seed: heists.seed,
      spotlightId: heists.spotlightId,
      challengerUserId: heists.challengerUserId,
      winnerUserId: heists.winnerUserId,
      createdAt: heists.createdAt,
    })
    .from(heists)
    .orderBy(desc(heists.createdAt))
    .limit(10);

  return NextResponse.json({
    serverTime: Date.now(),
    heists: rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    config: {
      durationMs: CONFIG.heist.durationMs,
      starCount: CONFIG.heist.starCount,
      winThreshold: CONFIG.heist.winThreshold,
      entryCost: CONFIG.orbs.heistEntryCost,
    },
    enabled: await isFeatureEnabled("heist"),
  });
}

/** Start a Spotlight Heist attempt against the current Main Character. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "heist", session.user.id);
  if (limited) return limited;
  if (!(await isFeatureEnabled("heist"))) {
    return NextResponse.json({ error: "Heist disabled", code: "flag_off" }, { status: 403 });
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
    return NextResponse.json({ error: "No active spotlight to heist" }, { status: 404 });
  }
  if (active.userId === session.user.id) {
    return NextResponse.json({ error: "Cannot heist your own spotlight" }, { status: 409 });
  }

  const [user] = await db
    .select({ cityId: users.cityId })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  const seed = randomBytes(16).toString("hex");

  try {
    const created = await db.transaction(async (tx) => {
      const { balance } = await applyOrbDelta(tx, {
        userId: session.user.id,
        delta: -CONFIG.orbs.heistEntryCost,
        reason: "heist_entry",
        refType: "spotlight",
        refId: active.id,
      });

      const cityId =
        user?.cityId &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          user.cityId,
        )
          ? user.cityId
          : null;

      const [row] = await tx
        .insert(heists)
        .values({
          spotlightId: active.id,
          challengerUserId: session.user.id,
          challengerCityId: cityId,
          status: "playing",
          seed,
        })
        .returning();

      return { row: row!, balance };
    });

    // Optional body ignored on create — play is PATCH/submit
    void req;

    return NextResponse.json({
      ok: true,
      heist: {
        id: created.row.id,
        seed: created.row.seed,
        status: created.row.status,
        durationMs: CONFIG.heist.durationMs,
        starCount: CONFIG.heist.starCount,
        winThreshold: CONFIG.heist.winThreshold,
      },
      balance: created.balance,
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

/** Submit Star Catcher input log for server replay. */
export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "heist", session.user.id);
  if (limited) return limited;
  if (!(await isFeatureEnabled("heist"))) {
    return NextResponse.json({ error: "Heist disabled", code: "flag_off" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const heistId = typeof json.heistId === "string" ? json.heistId : null;
  const parsed = HeistSubmitSchema.safeParse(json);
  if (!heistId || !parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [heist] = await db.select().from(heists).where(eq(heists.id, heistId)).limit(1);
  if (!heist) {
    return NextResponse.json({ error: "Heist not found" }, { status: 404 });
  }
  if (heist.challengerUserId !== session.user.id) {
    return NextResponse.json({ error: "Not your heist" }, { status: 403 });
  }
  if (heist.status !== "playing") {
    return NextResponse.json({ error: `Heist is ${heist.status}` }, { status: 409 });
  }
  if (!heist.seed || heist.seed !== parsed.data.seed) {
    return NextResponse.json({ error: "Seed mismatch" }, { status: 400 });
  }

  const replay = replayStarCatcher(heist.seed, parsed.data.events);
  const won = heistSucceeded(replay.score);

  const result = await db.transaction(async (tx) => {
    await tx
      .update(heists)
      .set({
        status: won ? "won" : "lost",
        score: replay.score,
        winnerUserId: won ? session.user.id : null,
        inputLog: JSON.stringify({
          seed: heist.seed,
          events: parsed.data.events,
          score: replay.score,
          caught: replay.caught,
          replayedAt: Date.now(),
        }),
      })
      .where(eq(heists.id, heist.id));

    if (won && heist.spotlightId) {
      const now = new Date();
      // End current spotlight early
      await tx
        .update(spotlights)
        .set({ endsAt: now })
        .where(eq(spotlights.id, heist.spotlightId));

      const ends = new Date(
        now.getTime() + CONFIG.spotlight.durationHours * 60 * 60_000,
      );
      const [fresh] = await tx
        .insert(spotlights)
        .values({
          userId: session.user.id,
          startsAt: now,
          endsAt: ends,
          reason: "heist_steal",
        })
        .returning();

      await applyOrbDelta(tx, {
        userId: session.user.id,
        delta: CONFIG.orbs.heistWinBonus,
        reason: "heist_win",
        refType: "heist",
        refId: heist.id,
      });

      const season = await ensureActiveSeason();
      await applyFameDelta(tx, {
        userId: session.user.id,
        delta: CONFIG.fame.heistWin,
        reason: "heist_win",
        seasonId: season.id,
        refType: "heist",
        refId: heist.id,
      });

      return { spotlight: fresh! };
    }

    return { spotlight: null };
  });

  return NextResponse.json({
    ok: true,
    won,
    score: replay.score,
    threshold: CONFIG.heist.winThreshold,
    caught: replay.caught,
    spotlightId: result.spotlight?.id ?? null,
  });
}
