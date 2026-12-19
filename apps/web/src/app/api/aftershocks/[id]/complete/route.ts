import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requireAgeGate } from "@/lib/age-gate";
import { completeAftershock } from "@/lib/aftershock-service";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isUuid } from "@stw/shared";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ageBlocked = await requireAgeGate(session.user.id);
  if (ageBlocked) return ageBlocked;

  const limited = await enforceRateLimit(req, "proof", session.user.id);
  if (limited) return limited;

  const { id } = await ctx.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const body = await req.json().catch(() => ({}));
  const result = await completeAftershock({
    aftershockId: id,
    userId: session.user.id,
    body,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    aftershockId: result.aftershockId,
    slotBonus: result.slotBonus,
    parentBonus: result.parentBonus,
    magnitude: result.magnitude,
    orbsCredited: result.orbsCredited,
    balance: result.balance,
  });
}
