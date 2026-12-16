import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  findBannedKeyword,
  TaskProposalCreateSchema,
} from "@stw/shared";
import { bannedKeywords, taskProposals } from "@stw/db";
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
    .from(taskProposals)
    .where(eq(taskProposals.proposerUserId, session.user.id))
    .orderBy(desc(taskProposals.createdAt))
    .limit(30);

  return NextResponse.json({
    proposals: rows.map((r) => ({
      id: r.id,
      title: r.title,
      status: r.status,
      flaggedKeyword: r.flaggedKeyword,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforceRateLimit(req, "proposal", session.user.id);
  if (limited) return limited;

  const body = TaskProposalCreateSchema.safeParse(
    await req.json().catch(() => ({})),
  );
  if (!body.success) {
    return NextResponse.json(
      { error: "Invalid body", details: body.error.flatten() },
      { status: 400 },
    );
  }

  const db = getDb();
  const keywords = await db.select().from(bannedKeywords);
  const hay = `${body.data.title}\n${body.data.summary}\n${body.data.deepLink}`;
  const hit = findBannedKeyword(
    hay,
    keywords.map((k) => k.keyword),
  );

  const [row] = await db
    .insert(taskProposals)
    .values({
      proposerUserId: session.user.id,
      title: body.data.title,
      summary: body.data.summary,
      platform: body.data.platform,
      deepLink: body.data.deepLink,
      status: hit ? "flagged" : "pending",
      flaggedKeyword: hit,
    })
    .returning();

  return NextResponse.json(
    {
      proposal: {
        id: row!.id,
        status: row!.status,
        flaggedKeyword: row!.flaggedKeyword,
      },
    },
    { status: 201 },
  );
}
