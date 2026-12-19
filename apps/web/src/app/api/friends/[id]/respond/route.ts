import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { FriendRespondSchema, isUuid } from "@stw/shared";
import { friends } from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforceRateLimit(req, "friend", session.user.id);
  if (limited) return limited;

  const { id } = await ctx.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const body = FriendRespondSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [row] = await db.select().from(friends).where(eq(friends.id, id)).limit(1);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (row.friendUserId !== session.user.id) {
    return NextResponse.json(
      { error: "Only the recipient can respond" },
      { status: 403 },
    );
  }
  if (row.status !== "pending") {
    return NextResponse.json({ error: `Already ${row.status}` }, { status: 409 });
  }

  const status = body.data.action === "accept" ? "accepted" : "declined";
  const [updated] = await db
    .update(friends)
    .set({ status, respondedAt: new Date() })
    .where(and(eq(friends.id, id), eq(friends.status, "pending")))
    .returning();

  return NextResponse.json({ friendship: updated });
}
