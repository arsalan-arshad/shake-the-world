import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { proofs } from "@stw/db";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { createProofDownloadUrl } from "@/lib/s3";
import { isUuid } from "@stw/shared";

export const dynamic = "force-dynamic";

/** Short-lived private GET URL for admin spot-check review. */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "admin" && role !== "moderator")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const db = getDb();
  const [proof] = await db.select().from(proofs).where(eq(proofs.id, id)).limit(1);
  if (!proof) {
    return NextResponse.json({ error: "Proof not found" }, { status: 404 });
  }
  if (!proof.storageKey) {
    return NextResponse.json(
      { error: "Proof has no stored image" },
      { status: 404 },
    );
  }

  const signed = await createProofDownloadUrl(proof.storageKey);
  if (!signed) {
    return NextResponse.json(
      { error: "Object storage unavailable", code: "s3_unconfigured" },
      { status: 503 },
    );
  }

  const url = new URL(_req.url);
  if (url.searchParams.get("redirect") === "1") {
    return NextResponse.redirect(signed.url);
  }

  return NextResponse.json({
    url: signed.url,
    expiresIn: signed.expiresIn,
    storageKey: proof.storageKey,
  });
}
