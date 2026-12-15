import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { EquipItemSchema } from "@stw/shared";
import { avatarItems, userItems } from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const rows = await db
    .select({
      userItemId: userItems.id,
      itemId: avatarItems.id,
      slug: avatarItems.slug,
      name: avatarItems.name,
      kind: avatarItems.kind,
      equipped: userItems.equipped,
      acquiredAt: userItems.acquiredAt,
    })
    .from(userItems)
    .innerJoin(avatarItems, eq(userItems.itemId, avatarItems.id))
    .where(eq(userItems.userId, session.user.id));

  return NextResponse.json({
    items: rows.map((r) => ({
      ...r,
      acquiredAt: r.acquiredAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "inventory", session.user.id);
  if (limited) return limited;
  const body = EquipItemSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [owned] = await db
    .select()
    .from(userItems)
    .where(
      and(
        eq(userItems.userId, session.user.id),
        eq(userItems.itemId, body.data.itemId),
      ),
    )
    .limit(1);
  if (!owned) {
    return NextResponse.json({ error: "Item not owned" }, { status: 404 });
  }

  if (body.data.equipped) {
    // Unequip other items of same kind
    const [item] = await db
      .select()
      .from(avatarItems)
      .where(eq(avatarItems.id, body.data.itemId))
      .limit(1);
    if (item) {
      const sameKind = await db
        .select({ id: userItems.id })
        .from(userItems)
        .innerJoin(avatarItems, eq(userItems.itemId, avatarItems.id))
        .where(
          and(
            eq(userItems.userId, session.user.id),
            eq(avatarItems.kind, item.kind),
          ),
        );
      for (const row of sameKind) {
        await db
          .update(userItems)
          .set({ equipped: false })
          .where(eq(userItems.id, row.id));
      }
    }
  }

  await db
    .update(userItems)
    .set({ equipped: body.data.equipped })
    .where(eq(userItems.id, owned.id));

  return NextResponse.json({ ok: true, equipped: body.data.equipped });
}
