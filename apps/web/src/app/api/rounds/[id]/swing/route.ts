import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import {
  CONFIG,
  SwingInputSchema,
  swingWeightFromOrbs,
} from "@stw/shared";
import { applyOrbDelta, OrbError, roundOptions, rounds, swings } from "@stw/db";
import { auth } from "@/auth";
import { requireAgeGate } from "@/lib/age-gate";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { invalidRoundIdResponse } from "@/lib/round-id";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ageBlocked = await requireAgeGate(session.user.id);
  if (ageBlocked) return ageBlocked;

  const limited = await enforceRateLimit(req, "swing", session.user.id);
  if (limited) return limited;

  const { id: roundId } = await ctx.params;
  const invalid = invalidRoundIdResponse(roundId);
  if (invalid) return invalid;
  const body = SwingInputSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
  if (!round) {
    return NextResponse.json({ error: "Round not found" }, { status: 404 });
  }
  if (round.status !== "voting") {
    return NextResponse.json(
      { error: `Swings closed (status=${round.status})` },
      { status: 409 },
    );
  }

  const shakeAt = round.shakeStartsAt?.getTime();
  if (!shakeAt) {
    return NextResponse.json({ error: "Round timeline incomplete" }, { status: 409 });
  }
  const windowMs = CONFIG.voting.swingWindowMinutes * 60_000;
  const now = Date.now();
  if (now < shakeAt - windowMs) {
    return NextResponse.json(
      { error: "Swing window not open yet", opensAt: new Date(shakeAt - windowMs).toISOString() },
      { status: 409 },
    );
  }

  const [option] = await db
    .select()
    .from(roundOptions)
    .where(
      and(eq(roundOptions.id, body.data.optionId), eq(roundOptions.roundId, roundId)),
    )
    .limit(1);
  if (!option) {
    return NextResponse.json({ error: "Option not in this round" }, { status: 400 });
  }

  const weight = swingWeightFromOrbs(body.data.orbs);

  try {
    const result = await db.transaction(async (tx) => {
      const { balance } = await applyOrbDelta(tx, {
        userId: session.user.id,
        delta: -body.data.orbs,
        reason: "swing",
        refType: "round",
        refId: roundId,
      });

      await tx.insert(swings).values({
        roundId,
        optionId: option.id,
        userId: session.user.id,
        orbsSpent: body.data.orbs,
        weight,
      });

      await tx
        .update(roundOptions)
        .set({ swingWeight: sql`${roundOptions.swingWeight} + ${weight}` })
        .where(eq(roundOptions.id, option.id));

      return { balance, weight };
    });

    return NextResponse.json({
      ok: true,
      orbsSpent: body.data.orbs,
      weight: result.weight,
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
