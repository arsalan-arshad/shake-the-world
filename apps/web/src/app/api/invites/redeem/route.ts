import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { CONFIG, InviteRedeemSchema, isoWeekKey } from "@stw/shared";
import {
  creditOrbsOnce,
  inviteRedemptions,
  invites,
} from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforceRateLimit(req, "invite", session.user.id);
  if (limited) return limited;

  const body = InviteRedeemSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [invite] = await db
    .select()
    .from(invites)
    .where(eq(invites.code, body.data.code))
    .limit(1);

  if (!invite) {
    return NextResponse.json({ error: "Invite not found" }, { status: 404 });
  }
  if (invite.createdBy === session.user.id) {
    return NextResponse.json({ error: "Cannot redeem your own invite" }, { status: 400 });
  }
  if (invite.usesLeft <= 0) {
    return NextResponse.json({ error: "Invite exhausted" }, { status: 409 });
  }
  if (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: "Invite expired" }, { status: 409 });
  }

  const [prior] = await db
    .select()
    .from(inviteRedemptions)
    .where(eq(inviteRedemptions.redeemerUserId, session.user.id))
    .limit(1);
  if (prior) {
    return NextResponse.json(
      { error: "Already redeemed an invite", code: "already_redeemed" },
      { status: 409 },
    );
  }

  const weekKey = isoWeekKey();
  if (invite.createdBy) {
    const [weekCount] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(inviteRedemptions)
      .innerJoin(invites, eq(invites.id, inviteRedemptions.inviteId))
      .where(
        and(eq(invites.createdBy, invite.createdBy), eq(inviteRedemptions.weekKey, weekKey)),
      );
    if (Number(weekCount?.n ?? 0) >= CONFIG.orbs.inviteWeeklyCap) {
      // Still allow redeem for the invitee; creator skips orb credit this week.
    } else {
      await creditOrbsOnce(db, {
        userId: invite.createdBy,
        delta: CONFIG.orbs.inviteCreatorReward,
        reason: "invite_creator",
        refType: "invite_redeem",
        refId: `${invite.id}:${session.user.id}`,
      });
    }
  }

  await db.insert(inviteRedemptions).values({
    inviteId: invite.id,
    redeemerUserId: session.user.id,
    weekKey,
  });

  await db
    .update(invites)
    .set({ usesLeft: sql`greatest(0, ${invites.usesLeft} - 1)` })
    .where(eq(invites.id, invite.id));

  await creditOrbsOnce(db, {
    userId: session.user.id,
    delta: CONFIG.orbs.inviteRedeemReward,
    reason: "invite_redeem",
    refType: "invite",
    refId: invite.id,
  });

  return NextResponse.json({
    ok: true,
    code: invite.code,
    orbs: CONFIG.orbs.inviteRedeemReward,
  });
}
