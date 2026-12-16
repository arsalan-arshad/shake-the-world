import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { CONFIG } from "@stw/shared";
import { users } from "@stw/db";
import { getDb } from "./db.js";

/**
 * Fade Away: mark players ghost when fame ≤ 0 or inactive past threshold.
 * Called at round settle alongside ghost_warning push.
 */
export async function applyFadeAwayGhosts() {
  const db = getDb();
  const now = new Date();
  const cutoff = new Date(
    Date.now() - CONFIG.fadeAway.inactiveHours * 60 * 60 * 1000,
  );

  const updated = await db
    .update(users)
    .set({
      isGhost: true,
      ghostedAt: sql`coalesce(${users.ghostedAt}, ${now})`,
      updatedAt: now,
    })
    .where(
      and(
        isNull(users.deletedAt),
        eq(users.isGhost, false),
        or(lte(users.fame, 0), lte(users.lastActiveAt, cutoff)),
      ),
    )
    .returning({ id: users.id });

  return { ghosted: updated.length };
}
