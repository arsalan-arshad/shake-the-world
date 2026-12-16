import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { CONFIG, InviteCreateSchema } from "@stw/shared";
import { invites } from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function randomCode(len = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const rows = await db
    .select()
    .from(invites)
    .where(eq(invites.createdBy, session.user.id))
    .orderBy(desc(invites.createdAt))
    .limit(20);

  return NextResponse.json({
    invites: rows.map((r) => ({
      id: r.id,
      code: r.code,
      usesLeft: r.usesLeft,
      expiresAt: r.expiresAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
    config: {
      creatorReward: CONFIG.orbs.inviteCreatorReward,
      redeemReward: CONFIG.orbs.inviteRedeemReward,
      weeklyCap: CONFIG.orbs.inviteWeeklyCap,
    },
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforceRateLimit(req, "invite", session.user.id);
  if (limited) return limited;

  const body = InviteCreateSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const code = randomCode(8);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const [row] = await db
    .insert(invites)
    .values({
      code,
      createdBy: session.user.id,
      usesLeft: body.data.uses ?? 3,
      expiresAt,
    })
    .returning();

  return NextResponse.json(
    {
      invite: {
        id: row!.id,
        code: row!.code,
        usesLeft: row!.usesLeft,
        expiresAt: row!.expiresAt?.toISOString() ?? null,
      },
    },
    { status: 201 },
  );
}
