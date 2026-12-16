import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { CONFIG } from "@stw/shared";
import { aftershockCompletions } from "@stw/db";
import { listAftershocksForLatestRound } from "@/lib/aftershock-service";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  const data = await listAftershocksForLatestRound();

  let mine: string[] = [];
  if (session?.user?.id && data.aftershocks.length > 0) {
    const db = getDb();
    const ids = data.aftershocks.map((a) => a.id);
    const rows = await db
      .select({ aftershockId: aftershockCompletions.aftershockId })
      .from(aftershockCompletions)
      .where(eq(aftershockCompletions.userId, session.user.id));
    mine = rows
      .map((r) => r.aftershockId)
      .filter((id) => ids.includes(id));
  }

  return NextResponse.json({
    serverTime: Date.now(),
    round: data.round
      ? {
          id: data.round.id,
          dayKey: data.round.dayKey,
          status: data.round.status,
          magnitude: data.round.magnitude,
          title: data.round.title,
        }
      : null,
    shake: data.shake
      ? {
          id: data.shake.id,
          baseMagnitude: data.shake.magnitude,
        }
      : null,
    parentBonus: data.parentBonus,
    maxBonus: CONFIG.magnitude.aftershockMaxBonus,
    aftershocks: data.aftershocks,
    me: session?.user?.id
      ? { completedIds: mine, userId: session.user.id }
      : null,
  });
}
