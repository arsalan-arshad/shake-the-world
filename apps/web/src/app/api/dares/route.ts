import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { dareRuns, worldDares } from "@stw/db";
import { CONFIG } from "@stw/shared";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const catalog = await db
    .select()
    .from(worldDares)
    .where(eq(worldDares.active, true));

  const [openRun] = await db
    .select({
      run: dareRuns,
      dare: worldDares,
    })
    .from(dareRuns)
    .innerJoin(worldDares, eq(dareRuns.dareId, worldDares.id))
    .where(eq(dareRuns.status, "open"))
    .orderBy(desc(dareRuns.createdAt))
    .limit(1);

  const now = new Date();
  const [activeSkin] = await db
    .select({
      skinKey: worldDares.skinKey,
      skinEndsAt: dareRuns.skinEndsAt,
      title: worldDares.title,
    })
    .from(dareRuns)
    .innerJoin(worldDares, eq(dareRuns.dareId, worldDares.id))
    .where(eq(dareRuns.status, "won"))
    .orderBy(desc(dareRuns.skinEndsAt))
    .limit(1);

  const skinLive =
    activeSkin?.skinEndsAt && activeSkin.skinEndsAt.getTime() > now.getTime()
      ? activeSkin
      : null;

  return NextResponse.json({
    serverTime: Date.now(),
    catalog: catalog.map((d) => ({
      id: d.id,
      slug: d.slug,
      title: d.title,
      description: d.description,
      skinKey: d.skinKey,
      goalTarget: d.goalTarget,
    })),
    open: openRun
      ? {
          id: openRun.run.id,
          progress: openRun.run.progress,
          goalTarget: openRun.dare.goalTarget,
          title: openRun.dare.title,
          skinKey: openRun.dare.skinKey,
          roundId: openRun.run.roundId,
        }
      : null,
    activeSkin: skinLive
      ? {
          skinKey: skinLive.skinKey ?? "default",
          title: skinLive.title,
          endsAt: skinLive.skinEndsAt!.toISOString(),
        }
      : { skinKey: "default", title: null, endsAt: null },
    config: {
      injectCooldownDays: CONFIG.dares.injectCooldownDays,
      goalParticipants: CONFIG.dares.goalParticipants,
      skinDurationHours: CONFIG.dares.skinDurationHours,
      skins: CONFIG.dares.skins,
    },
  });
}
