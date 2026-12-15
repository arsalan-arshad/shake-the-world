import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { RelicSelectSchema, CONFIG } from "@stw/shared";
import { relics } from "@stw/db";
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
    .select()
    .from(relics)
    .where(eq(relics.userId, session.user.id))
    .orderBy(desc(relics.createdAt));

  return NextResponse.json({
    catalog: CONFIG.relics.catalog,
    relics: rows.map((r) => ({
      id: r.id,
      seasonId: r.seasonId,
      slug: r.slug,
      meta: r.meta ? safeJson(r.meta) : null,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

/** Choose / replace pending relic slug (once per archived season). */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "relic", session.user.id);
  if (limited) return limited;
  const body = RelicSelectSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid relic" }, { status: 400 });
  }

  const db = getDb();
  const [pending] = await db
    .select()
    .from(relics)
    .where(eq(relics.userId, session.user.id))
    .orderBy(desc(relics.createdAt))
    .limit(1);

  if (!pending) {
    return NextResponse.json({ error: "No relic to select" }, { status: 404 });
  }

  const meta = pending.meta ? safeJson(pending.meta) : {};
  if (meta && typeof meta === "object" && meta.pendingSelect === false) {
    return NextResponse.json({ error: "Already selected" }, { status: 409 });
  }

  await db
    .update(relics)
    .set({
      slug: body.data.slug,
      meta: JSON.stringify({ ...((meta as object) ?? {}), pendingSelect: false }),
    })
    .where(and(eq(relics.id, pending.id), eq(relics.userId, session.user.id)));

  return NextResponse.json({ ok: true, slug: body.data.slug });
}

function safeJson(raw: string) {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}
