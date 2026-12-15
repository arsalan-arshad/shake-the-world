import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import {
  CONFIG,
  NominateTargetSchema,
  isTargetEligible,
} from "@stw/shared";
import {
  applyOrbDelta,
  OrbError,
  realWorldNominations,
  realWorldTargets,
} from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import {
  getUserTeam,
  isRealWorldRaidEnabled,
  nominationProgress,
} from "@/lib/real-world";

export const dynamic = "force-dynamic";

/** Villains nominate an admin-approved target (orb cost). */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "nominate", session.user.id);
  if (limited) return limited;

  if (!(await isRealWorldRaidEnabled())) {
    return NextResponse.json(
      { error: "Real-world raids disabled", code: "kill_switch" },
      { status: 403 },
    );
  }

  const team = await getUserTeam(session.user.id);
  if (team !== "villain") {
    return NextResponse.json(
      { error: "Only Villains can nominate Unfollow Raids", code: "team" },
      { status: 403 },
    );
  }

  const body = NominateTargetSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [target] = await db
    .select()
    .from(realWorldTargets)
    .where(eq(realWorldTargets.id, body.data.targetId))
    .limit(1);
  if (
    !target ||
    !isTargetEligible({
      approved: target.approved,
      status: target.status,
      cooldownUntil: target.cooldownUntil,
    })
  ) {
    return NextResponse.json(
      { error: "Target not eligible", code: "ineligible" },
      { status: 404 },
    );
  }

  const [existing] = await db
    .select()
    .from(realWorldNominations)
    .where(
      and(
        eq(realWorldNominations.targetId, target.id),
        eq(realWorldNominations.nominatorUserId, session.user.id),
        eq(realWorldNominations.status, "pending"),
      ),
    )
    .limit(1);
  if (existing) {
    const progress = await nominationProgress(target.id);
    return NextResponse.json({
      ok: true,
      alreadyNominated: true,
      progress,
    });
  }

  try {
    await db.transaction(async (tx) => {
      await applyOrbDelta(tx, {
        userId: session.user.id,
        delta: -CONFIG.realWorld.nominationOrbCost,
        reason: "real_world_nominate",
        refType: "real_world_target",
        refId: target.id,
      });
      await tx.insert(realWorldNominations).values({
        nominatorUserId: session.user.id,
        targetId: target.id,
        handle: target.handle,
        platform: target.platform,
        status: "pending",
        orbSpent: CONFIG.realWorld.nominationOrbCost,
      });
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

  const progress = await nominationProgress(target.id);
  return NextResponse.json({
    ok: true,
    alreadyNominated: false,
    progress,
  });
}
