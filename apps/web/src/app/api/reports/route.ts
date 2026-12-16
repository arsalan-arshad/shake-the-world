import { NextResponse } from "next/server";
import { CONFIG, ReportCreateSchema } from "@stw/shared";
import { reports } from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { adjustTrust } from "@/lib/ghost";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforceRateLimit(req, "report", session.user.id);
  if (limited) return limited;

  const body = ReportCreateSchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const db = getDb();
  const [row] = await db
    .insert(reports)
    .values({
      reporterUserId: session.user.id,
      targetType: body.data.targetType,
      targetId: body.data.targetId,
      reason: body.data.reason,
      status: "open",
    })
    .returning();

  // Auto trust hit when reporting a user
  let trustAfter: number | null = null;
  if (body.data.targetType === "user") {
    trustAfter = await adjustTrust(
      body.data.targetId,
      CONFIG.trust.reportDelta,
    );
  }

  return NextResponse.json(
    {
      report: {
        id: row!.id,
        targetType: row!.targetType,
        targetId: row!.targetId,
        status: row!.status,
      },
      trustAfter,
    },
    { status: 201 },
  );
}
