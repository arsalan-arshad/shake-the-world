import { NextResponse } from "next/server";
import { CONFIG } from "@stw/shared";
import { applyFameDelta, applyOrbDelta, OrbError } from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import {
  clearGhost,
  getUserGhostState,
  syncGhostFlagForUser,
} from "@/lib/ghost";
import { ensureActiveSeason } from "@/lib/season";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await syncGhostFlagForUser(session.user.id);
  const state = await getUserGhostState(session.user.id);
  return NextResponse.json({
    me: state
      ? {
          ...state,
          ghostedAt: state.ghostedAt?.toISOString() ?? null,
          lastActiveAt: state.lastActiveAt?.toISOString() ?? null,
          bannedAt: state.bannedAt?.toISOString() ?? null,
        }
      : null,
    config: {
      inactiveHours: CONFIG.fadeAway.inactiveHours,
      selfReviveOrbCost: CONFIG.fadeAway.selfReviveOrbCost,
    },
  });
}

/** Self-revive: spend orbs, clear ghost, small fame boost. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforceRateLimit(req, "write", session.user.id);
  if (limited) return limited;

  const state = await getUserGhostState(session.user.id);
  if (!state) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!state.isGhost) {
    return NextResponse.json({ error: "Not a ghost", code: "not_ghost" }, { status: 409 });
  }

  const db = getDb();
  const cost = CONFIG.fadeAway.selfReviveOrbCost;
  try {
    await applyOrbDelta(db, {
      userId: session.user.id,
      delta: -cost,
      reason: "self_revive",
      refType: "ghost",
      refId: state.ghostedAt?.toISOString() ?? "self",
    });
  } catch (e) {
    if (e instanceof OrbError) {
      return NextResponse.json(
        { error: e.message, code: e.code },
        { status: 409 },
      );
    }
    throw e;
  }

  await clearGhost(session.user.id);
  const season = await ensureActiveSeason();
  await applyFameDelta(db, {
    userId: session.user.id,
    delta: CONFIG.fadeAway.reviveFameBoost,
    reason: "revive",
    seasonId: season.id,
    refType: "self_revive",
    refId: new Date().toISOString().slice(0, 10),
  });

  const next = await getUserGhostState(session.user.id);
  return NextResponse.json({
    ok: true,
    me: next
      ? {
          ...next,
          ghostedAt: next.ghostedAt?.toISOString() ?? null,
          lastActiveAt: next.lastActiveAt?.toISOString() ?? null,
          bannedAt: next.bannedAt?.toISOString() ?? null,
        }
      : null,
    orbsSpent: cost,
  });
}
