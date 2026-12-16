import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { users } from "@stw/db";
import { getDb } from "./db";

export async function userAgeGateOk(userId: string): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ ageGateOk: users.ageGateOk })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return Boolean(row?.ageGateOk);
}

/** Returns 403 JSON when the player has not confirmed 13+. */
export async function requireAgeGate(
  userId: string,
): Promise<NextResponse | null> {
  const ok = await userAgeGateOk(userId);
  if (ok) return null;
  return NextResponse.json(
    {
      error: "Age confirmation required",
      code: "age_gate_required",
      ageGatePath: "/age-gate",
    },
    { status: 403 },
  );
}
