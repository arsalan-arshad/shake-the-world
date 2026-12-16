import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { CONFIG, ReviveFriendSchema } from "@stw/shared";
import {
  applyFameDelta,
  creditFameOnce,
  friends,
  users,
} from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { clearGhost, getUserGhostState } from "@/lib/ghost";
import { ensureActiveSeason } from "@/lib/season";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforceRateLimit(req, "friend", session.user.id);
  if (limited) return limited;

  const body = ReviveFriendSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const me = await getUserGhostState(session.user.id);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (me.isGhost) {
    return NextResponse.json(
      { error: "Ghosts cannot revive others — self-revive first", code: "ghost" },
      { status: 403 },
    );
  }

  const db = getDb();
  const friendId = body.data.friendUserId;

  const [link] = await db
    .select()
    .from(friends)
    .where(
      and(
        eq(friends.status, "accepted"),
        or(
          and(eq(friends.userId, session.user.id), eq(friends.friendUserId, friendId)),
          and(eq(friends.userId, friendId), eq(friends.friendUserId, session.user.id)),
        ),
      ),
    )
    .limit(1);

  if (!link) {
    return NextResponse.json(
      { error: "Not friends with that player" },
      { status: 403 },
    );
  }

  const [target] = await db
    .select()
    .from(users)
    .where(eq(users.id, friendId))
    .limit(1);
  if (!target?.isGhost) {
    return NextResponse.json(
      { error: "Player is not a ghost" },
      { status: 409 },
    );
  }

  await clearGhost(friendId);
  const season = await ensureActiveSeason();
  await applyFameDelta(db, {
    userId: friendId,
    delta: CONFIG.fadeAway.reviveFameBoost,
    reason: "revive",
    seasonId: season.id,
    refType: "revive",
    refId: `${session.user.id}:${friendId}`,
  });
  await creditFameOnce(db, {
    userId: session.user.id,
    delta: CONFIG.fadeAway.friendReviveFame,
    reason: "friend_revive",
    seasonId: season.id,
    refType: "revive",
    refId: friendId,
  });

  return NextResponse.json({
    ok: true,
    revivedUserId: friendId,
    shareKind: "revive",
  });
}
