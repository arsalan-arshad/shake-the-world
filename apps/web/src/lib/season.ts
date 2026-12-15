import { and, desc, eq, gt, lte } from "drizzle-orm";
import { CONFIG } from "@stw/shared";
import { raids, seasons } from "@stw/db";
import { getDb } from "@/lib/db";

export async function getActiveSeason() {
  const db = getDb();
  const [active] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "active"))
    .orderBy(desc(seasons.number))
    .limit(1);
  if (active) return active;

  const [any] = await db
    .select()
    .from(seasons)
    .orderBy(desc(seasons.number))
    .limit(1);
  return any ?? null;
}

export async function ensureActiveSeason() {
  const existing = await getActiveSeason();
  if (existing && existing.status === "active") return existing;

  const db = getDb();
  const now = new Date();
  const ends = new Date(
    now.getTime() + CONFIG.seasons.lengthDays * 24 * 60 * 60_000,
  );
  const nextNumber = existing ? existing.number + 1 : 1;
  const [created] = await db
    .insert(seasons)
    .values({
      number: nextNumber,
      name: `Season ${nextNumber}`,
      startsAt: now,
      endsAt: ends,
      status: "active",
    })
    .returning();
  return created!;
}

export async function getOpenFameRaid(seasonId: string) {
  const db = getDb();
  const now = new Date();
  const [raid] = await db
    .select()
    .from(raids)
    .where(
      and(
        eq(raids.seasonId, seasonId),
        eq(raids.kind, "fame"),
        eq(raids.status, "open"),
        lte(raids.startsAt, now),
        gt(raids.endsAt, now),
      ),
    )
    .orderBy(desc(raids.createdAt))
    .limit(1);
  return raid ?? null;
}
