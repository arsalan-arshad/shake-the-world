import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { users } from "@stw/db";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const [row] = await db
    .select({ ageGateOk: users.ageGateOk })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  return NextResponse.json({
    ageGateOk: Boolean(row?.ageGateOk),
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "write", session.user.id);
  if (limited) return limited;

  const raw = (await req.json().catch(() => ({}))) as { confirmed?: unknown };
  if (raw.confirmed !== true) {
    return NextResponse.json(
      { error: "You must confirm you are 13 or older" },
      { status: 400 },
    );
  }

  const db = getDb();
  await db
    .update(users)
    .set({ ageGateOk: true })
    .where(eq(users.id, session.user.id));

  // Hint clients to refresh the JWT so middleware sees ageGateOk.
  return NextResponse.json({ ok: true, ageGateOk: true, refreshSession: true });
}
