import { NextResponse } from "next/server";
import { CONFIG, ProofPresignSchema } from "@stw/shared";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isFeatureEnabled } from "@/lib/feature-flags";
import {
  createProofUploadUrl,
  isS3Configured,
  proofObjectKey,
} from "@/lib/s3";
import { getActiveShakeRound } from "@/lib/proof-service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "proof", session.user.id);
  if (limited) return limited;

  if (!(await isFeatureEnabled("uploads"))) {
    return NextResponse.json(
      { error: "Screenshot uploads are disabled", code: "uploads_off" },
      { status: 403 },
    );
  }

  if (!isS3Configured()) {
    return NextResponse.json(
      {
        error: "Object storage is not configured (set S3_* env vars)",
        code: "s3_unconfigured",
      },
      { status: 503 },
    );
  }

  const body = ProofPresignSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json(
      { error: "Invalid body", details: body.error.flatten() },
      { status: 400 },
    );
  }

  const round = await getActiveShakeRound();
  if (!round) {
    return NextResponse.json({ error: "No active shake/proof round" }, { status: 409 });
  }

  const key = proofObjectKey({
    userId: session.user.id,
    roundId: round.id,
    sha256: body.data.sha256.toLowerCase(),
    contentType: body.data.contentType,
  });

  const signed = await createProofUploadUrl({
    key,
    contentType: body.data.contentType,
    contentLength: body.data.byteSize,
  });
  if (!signed) {
    return NextResponse.json(
      { error: "Could not create presigned URL", code: "s3_presign_failed" },
      { status: 503 },
    );
  }

  return NextResponse.json({
    storageKey: key,
    uploadUrl: signed.uploadUrl,
    expiresIn: signed.expiresIn,
    headers: {
      "Content-Type": body.data.contentType,
      "Content-Length": String(body.data.byteSize),
    },
    maxImageEdge: CONFIG.proof.maxImageEdge,
    roundId: round.id,
  });
}
