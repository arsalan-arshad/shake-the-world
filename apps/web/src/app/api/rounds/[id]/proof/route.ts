import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requireAgeGate } from "@/lib/age-gate";
import { enforceRateLimit } from "@/lib/rate-limit";
import { ProofSubmitSchema } from "@stw/shared";
import { ProofError, submitProof } from "@/lib/proof-service";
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

  const limited = await enforceRateLimit(req, "proof", session.user.id);
  if (limited) return limited;

  const { id } = await ctx.params;
  const invalid = invalidRoundIdResponse(id);
  if (invalid) return invalid;
  const body = ProofSubmitSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json(
      { error: "Invalid body", details: body.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const proof = await submitProof({
      roundId: id,
      userId: session.user.id,
      input: body.data,
    });
    return NextResponse.json({
      ok: true,
      proof: {
        id: proof.id,
        kind: proof.kind,
        trustWeight: proof.trustWeight,
        late: proof.late,
        spotCheckStatus: proof.spotCheckStatus,
      },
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
