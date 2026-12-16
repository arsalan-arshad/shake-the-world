import { NextResponse } from "next/server";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import {
  CONFIG,
  FriendRequestSchema,
} from "@stw/shared";
import { friends, users } from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { listGhostFriends } from "@/lib/ghost";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const uid = session.user.id;

  const links = await db
    .select({
      id: friends.id,
      userId: friends.userId,
      friendUserId: friends.friendUserId,
      status: friends.status,
      createdAt: friends.createdAt,
    })
    .from(friends)
    .where(or(eq(friends.userId, uid), eq(friends.friendUserId, uid)));

  const otherIds = [
    ...new Set(
      links.map((l) => (l.userId === uid ? l.friendUserId : l.userId)),
    ),
  ];
  const profiles =
    otherIds.length === 0
      ? []
      : await db
          .select({
            id: users.id,
            handle: users.handle,
            name: users.name,
            image: users.image,
            isGhost: users.isGhost,
            fame: users.fame,
          })
          .from(users)
          .where(inArray(users.id, otherIds));

  const byId = new Map(profiles.map((p) => [p.id, p]));
  const ghostFriends = await listGhostFriends(uid);

  return NextResponse.json({
    friends: links.map((l) => {
      const otherId = l.userId === uid ? l.friendUserId : l.userId;
      const p = byId.get(otherId);
      return {
        id: l.id,
        status: l.status,
        direction: l.userId === uid ? "outgoing" : "incoming",
        user: p
          ? {
              id: p.id,
              handle: p.handle,
              name: p.name,
              image: p.image,
              isGhost: p.isGhost,
              fame: p.fame,
            }
          : { id: otherId },
        createdAt: l.createdAt.toISOString(),
      };
    }),
    ghosts: ghostFriends.map((g) => ({
      id: g.id,
      handle: g.handle,
      name: g.name,
      fame: g.fame,
      ghostedAt: g.ghostedAt?.toISOString() ?? null,
      image: g.image,
    })),
    config: {
      maxFriends: CONFIG.friends.maxFriends,
      selfReviveOrbCost: CONFIG.fadeAway.selfReviveOrbCost,
    },
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforceRateLimit(req, "friend", session.user.id);
  if (limited) return limited;

  const body = FriendRequestSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const uid = session.user.id;
  const to = body.data.to.trim();

  const [target] = await db
    .select()
    .from(users)
    .where(
      to.includes("@") || to.includes("-")
        ? or(eq(users.id, to), eq(users.handle, to), eq(users.email, to))
        : or(eq(users.handle, to), eq(users.id, to)),
    )
    .limit(1);

  if (!target || target.deletedAt) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  if (target.id === uid) {
    return NextResponse.json({ error: "Cannot friend yourself" }, { status: 400 });
  }

  const [pendingOut] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(friends)
    .where(and(eq(friends.userId, uid), eq(friends.status, "pending")));
  if (Number(pendingOut?.n ?? 0) >= CONFIG.friends.maxPendingOutgoing) {
    return NextResponse.json(
      { error: "Too many pending requests", code: "pending_cap" },
      { status: 409 },
    );
  }

  const [accepted] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(friends)
    .where(
      and(
        eq(friends.status, "accepted"),
        or(eq(friends.userId, uid), eq(friends.friendUserId, uid)),
      ),
    );
  if (Number(accepted?.n ?? 0) >= CONFIG.friends.maxFriends) {
    return NextResponse.json(
      { error: "Friend list full", code: "friend_cap" },
      { status: 409 },
    );
  }

  const [existing] = await db
    .select()
    .from(friends)
    .where(
      or(
        and(eq(friends.userId, uid), eq(friends.friendUserId, target.id)),
        and(eq(friends.userId, target.id), eq(friends.friendUserId, uid)),
      ),
    )
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: "Already connected or pending", friendship: existing },
      { status: 409 },
    );
  }

  const [row] = await db
    .insert(friends)
    .values({
      userId: uid,
      friendUserId: target.id,
      status: "pending",
    })
    .returning();

  return NextResponse.json({ friendship: row }, { status: 201 });
}
