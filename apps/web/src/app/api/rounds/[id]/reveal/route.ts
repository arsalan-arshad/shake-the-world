import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { cities, raidRounds, realWorldTargets, rounds, shakes } from "@stw/db";
import { buildQuakeFx, isUuid, quakeTitle } from "@stw/shared";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const wantLatest = url.searchParams.get("latest") === "1" || id === "latest";
  const db = getDb();

  // Never pass non-UUID path segments (e.g. "latest") into a uuid column —
  // Postgres throws and the route 500s (empty-round live probe).
  let round =
    !wantLatest && isUuid(id)
      ? (
          await db.select().from(rounds).where(eq(rounds.id, id)).limit(1)
        )[0] ?? null
      : null;

  if (wantLatest) {
    const [found] = await db
      .select()
      .from(rounds)
      .where(inArray(rounds.status, ["reveal", "aftershocks", "settled"]))
      .orderBy(desc(rounds.settledAt), desc(rounds.scheduledAt))
      .limit(1);
    round = found ?? null;
  }

  if (!round) {
    // Latest is polled by the home planet + reveal page. 200 keeps the
    // browser console quiet when no shake has been revealed yet.
    if (wantLatest) {
      return NextResponse.json({
        serverTime: Date.now(),
        round: null,
        fx: null,
        realWorld: null,
        message:
          "No revealed shake yet — vote and Shake Hour must finish first.",
      });
    }
    return NextResponse.json(
      {
        error: "round_not_found",
        message: "No revealed shake yet — vote and Shake Hour must finish first.",
      },
      { status: 404 },
    );
  }

  if (round.magnitude == null) {
    return NextResponse.json(
      {
        error: "not_revealed",
        round: { id: round.id, status: round.status, dayKey: round.dayKey },
      },
      { status: 409 },
    );
  }

  const [shake] = await db
    .select()
    .from(shakes)
    .where(eq(shakes.roundId, round.id))
    .orderBy(desc(shakes.createdAt))
    .limit(1);

  let city: { name: string; lat: number; lng: number } | null = null;
  if (round.epicenterCityId) {
    const [c] = await db
      .select()
      .from(cities)
      .where(eq(cities.id, round.epicenterCityId))
      .limit(1);
    if (c) city = { name: c.name, lat: c.lat, lng: c.lng };
  }

  const fx = buildQuakeFx({
    roundId: round.id,
    dayKey: round.dayKey,
    magnitude: round.magnitude,
    title: round.title ?? quakeTitle(round.magnitude, city?.name),
    epicenterCityId: round.epicenterCityId,
    pEff: shake?.pEff ?? 0,
    impact: shake?.impact ?? 0,
    city,
  });

  const [rr] = await db
    .select()
    .from(raidRounds)
    .where(eq(raidRounds.roundId, round.id))
    .limit(1);
  let realWorld = null;
  if (rr) {
    const [tgt] = rr.targetId
      ? await db
          .select()
          .from(realWorldTargets)
          .where(eq(realWorldTargets.id, rr.targetId))
          .limit(1)
      : [];
    const baseline = rr.baselineCount;
    const latest = rr.resultCount120 ?? rr.resultCount60;
    realWorld = {
      status: rr.status,
      winnerTeam: rr.winnerTeam,
      dScore: rr.dScore,
      targetHandle: tgt?.handle ?? null,
      liveDelta:
        baseline != null && latest != null ? latest - baseline : null,
      disclaimer:
        "Follower deltas are indicative, not proof of attribution.",
    };
  }

  return NextResponse.json({
    serverTime: Date.now(),
    round: {
      id: round.id,
      dayKey: round.dayKey,
      status: round.status,
      magnitude: round.magnitude,
      title: round.title,
      epicenterCityId: round.epicenterCityId,
      revealedAt: shake?.revealedAt?.toISOString() ?? null,
    },
    fx,
    realWorld,
  });
}
