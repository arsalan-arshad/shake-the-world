import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requireAgeGate } from "@/lib/age-gate";
import { enforceRateLimit } from "@/lib/rate-limit";
import { DidItInputSchema } from "@stw/shared";
import { markDidIt, ProofError } from "@/lib/proof-service";
import { invalidRoundIdResponse } from "@/lib/round-id";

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

  const limited = await enforceRateLimit(req, "write", session.user.id);
  if (limited) return limited;

  const { id } = await ctx.params;
  const invalid = invalidRoundIdResponse(id);
  if (invalid) return invalid;
  const body = DidItInputSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  try {
    const result = await markDidIt({
      roundId: id,
      userId: session.user.id,
      cityId: body.data.cityId,
    });
    return NextResponse.json({
      ok: true,
      created: result.created,
      lateJoin: result.participation.lateJoin,
      didItAt: result.participation.didItAt?.toISOString() ?? null,
    });
  } catch (err) {
    if (err instanceof ProofError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status },
      );
    }
    throw err;
  }
}
