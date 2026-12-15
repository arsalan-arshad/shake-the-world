import { NextResponse } from "next/server";
import { CONFIG } from "@stw/shared";
import { auth } from "@/auth";
import {
  getOpenRealWorldRaidRound,
  getUserTeam,
  isRealWorldRaidEnabled,
  latestSnapshotsForTarget,
  listEligibleTargets,
  nominationProgress,
} from "@/lib/real-world";

export const dynamic = "force-dynamic";

/** Public list of admin-approved targets + open raid summary. */
export async function GET() {
  const enabled = await isRealWorldRaidEnabled();
  const session = await auth();
  const team = session?.user?.id
    ? await getUserTeam(session.user.id)
    : null;

  if (!enabled) {
    return NextResponse.json({
      enabled: false,
      targets: [],
      raid: null,
      me: { team },
      disclaimer:
        "Follower deltas are indicative, not proof of attribution.",
      config: {
        nominationOrbCost: CONFIG.realWorld.nominationOrbCost,
        nominationThreshold: CONFIG.realWorld.nominationThreshold,
        cooldownDays: CONFIG.realWorld.cooldownDays,
      },
    });
  }

  const targets = await listEligibleTargets();
  const withProgress = await Promise.all(
    targets.map(async (t) => {
      const progress = await nominationProgress(t.id);
      return {
        id: t.id,
        handle: t.handle,
        platform: t.platform,
        displayName: t.displayName,
        publicUrl: t.publicUrl,
        kind: t.kind,
        deltaTarget: t.deltaTarget,
        counterTargetId: t.counterTargetId,
        nominations: progress,
      };
    }),
  );

  const open = await getOpenRealWorldRaidRound();
  let raid = null;
  if (open?.raidRound && open.target) {
    const snaps = await latestSnapshotsForTarget(
      open.target.id,
      open.raidRound.id,
    );
    const baseline = snaps.baseline;
    const latest =
      snaps.t120 ?? snaps.t60 ?? snaps.baseline;
    raid = {
      id: open.raidRound.id,
      roundId: open.raidRound.roundId,
      status: open.raidRound.status,
      winnerTeam: open.raidRound.winnerTeam,
      dScore: open.raidRound.dScore,
      target: {
        id: open.target.id,
        handle: open.target.handle,
        displayName: open.target.displayName,
        platform: open.target.platform,
        publicUrl: open.target.publicUrl,
        kind: open.target.kind,
      },
      snapshots: snaps,
      liveDelta:
        baseline != null && latest != null ? latest - baseline : null,
    };
  }

  return NextResponse.json({
    enabled: true,
    targets: withProgress,
    raid,
    me: { team },
    disclaimer:
      "Follower deltas are indicative, not proof of attribution.",
    config: {
      nominationOrbCost: CONFIG.realWorld.nominationOrbCost,
      nominationThreshold: CONFIG.realWorld.nominationThreshold,
      cooldownDays: CONFIG.realWorld.cooldownDays,
    },
  });
}
