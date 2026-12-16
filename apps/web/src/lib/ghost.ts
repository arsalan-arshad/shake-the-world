import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { CONFIG, shouldGhost } from "@stw/shared";
import { friends, users } from "@stw/db";
import { getDb } from "@/lib/db";

export async function touchLastActive(userId: string) {
  const db = getDb();
  await db
    .update(users)
    .set({ lastActiveAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function getUserGhostState(userId: string) {
  const db = getDb();
  const [u] = await db
    .select({
      id: users.id,
      fame: users.fame,
      isGhost: users.isGhost,
      ghostedAt: users.ghostedAt,
      lastActiveAt: users.lastActiveAt,
      orbBalance: users.orbBalance,
      trustScore: users.trustScore,
      bannedAt: users.bannedAt,
      handle: users.handle,
      name: users.name,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return u ?? null;
}

export async function assertNotGhost(userId: string) {
  const u = await getUserGhostState(userId);
  if (!u) throw new GhostError("User not found", 404);
  if (u.bannedAt) throw new GhostError("Account banned", 403, "banned");
  if (u.isGhost) {
    throw new GhostError(
      "Ghosts cannot raid or boost — revive first",
      403,
      "ghost",
    );
  }
  return u;
}

/** Mark a single user ghost if fame/inactivity rules say so. */
export async function syncGhostFlagForUser(userId: string) {
  const db = getDb();
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u || u.deletedAt) return { ghosted: false };
  const now = new Date();
  const ghost = shouldGhost({
    fame: u.fame,
    lastActiveAt: u.lastActiveAt,
    now,
  });
  if (ghost && !u.isGhost) {
    await db
      .update(users)
      .set({ isGhost: true, ghostedAt: now, updatedAt: now })
      .where(eq(users.id, u.id));
    return { ghosted: true };
  }
  return { ghosted: false };
}

export async function clearGhost(userId: string) {
  const db = getDb();
  const now = new Date();
  await db
    .update(users)
    .set({
      isGhost: false,
      ghostedAt: null,
      lastActiveAt: now,
      updatedAt: now,
    })
    .where(eq(users.id, userId));
}

export async function listGhostFriends(userId: string) {
  const db = getDb();
  const links = await db
    .select()
    .from(friends)
    .where(
      and(
        eq(friends.status, "accepted"),
        or(eq(friends.userId, userId), eq(friends.friendUserId, userId)),
      ),
    );
  const otherIds = links.map((l) =>
    l.userId === userId ? l.friendUserId : l.userId,
  );
  if (otherIds.length === 0) return [];
  const rows = await db
    .select({
      id: users.id,
      handle: users.handle,
      name: users.name,
      fame: users.fame,
      ghostedAt: users.ghostedAt,
      image: users.image,
    })
    .from(users)
    .where(
      and(
        eq(users.isGhost, true),
        isNull(users.deletedAt),
        inArray(users.id, otherIds),
      ),
    );
  return rows;
}

export class GhostError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** Adjust trust_score with clamp. */
export async function adjustTrust(userId: string, delta: number) {
  const db = getDb();
  const [u] = await db
    .select({ trustScore: users.trustScore })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!u) return null;
  const next = Math.min(
    CONFIG.trust.max,
    Math.max(CONFIG.trust.min, u.trustScore + delta),
  );
  await db
    .update(users)
    .set({ trustScore: next, updatedAt: new Date() })
    .where(eq(users.id, userId));
  return next;
}
