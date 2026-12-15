import { eq } from "drizzle-orm";
import {
  accounts,
  pushSubscriptions,
  sessions,
  users,
} from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Soft-delete the signed-in account: mark deletedAt, drop sessions,
 * accounts, and push subscriptions. Hard purge is Phase 13 retention.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "delete", session.user.id);
  if (limited) return limited;

  const userId = session.user.id;
  const db = getDb();

  await db
    .update(users)
    .set({
      deletedAt: new Date(),
      email: null,
      handle: null,
      name: "deleted",
      image: null,
    })
    .where(eq(users.id, userId));

  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(accounts).where(eq(accounts.userId, userId));
  await db
    .delete(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));

  return Response.json({ ok: true });
}
