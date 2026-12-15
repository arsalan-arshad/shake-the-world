import { and, eq, gt, isNull, or } from "drizzle-orm";
import { CONFIG } from "@stw/shared";
import { slopZones, users } from "@stw/db";
import { getDb } from "@/lib/db";

/** Positive orb earnings reduced when the user's home city is in an active slop zone. */
export async function applySlopOrbPenalty(
  userId: string,
  delta: number,
): Promise<number> {
  if (delta <= 0) return delta;
  const db = getDb();
  const [user] = await db
    .select({ cityId: users.cityId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user?.cityId) return delta;

  const now = new Date();
  const [zone] = await db
    .select()
    .from(slopZones)
    .where(
      and(
        eq(slopZones.cityId, user.cityId),
        isNull(slopZones.clearedAt),
        or(isNull(slopZones.endsAt), gt(slopZones.endsAt, now)),
      ),
    )
    .limit(1);
  if (!zone) return delta;
  const penalty = zone.orbEarnPenalty ?? CONFIG.boss.slopOrbPenalty;
  return Math.max(0, Math.floor(delta * (1 - penalty)));
}
