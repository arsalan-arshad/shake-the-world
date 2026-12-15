import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { seasonRollovers, seasons } from "@stw/db";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const ended = await db
    .select()
    .from(seasons)
    .where(eq(seasons.status, "ended"))
    .orderBy(desc(seasons.number));

  const rollovers = await db
    .select()
    .from(seasonRollovers)
    .orderBy(desc(seasonRollovers.createdAt));

  return NextResponse.json({
    seasons: ended.map((s) => ({
      id: s.id,
      number: s.number,
      name: s.name,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt?.toISOString() ?? null,
      planetSeed: s.planetSeed,
      megaAttempts: s.megaAttempts,
    })),
    rollovers: rollovers.map((r) => ({
      fromSeasonId: r.fromSeasonId,
      toSeasonId: r.toSeasonId,
      magnitude: r.magnitude,
      bigBang: r.bigBang,
      planetSeed: r.planetSeed,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}
