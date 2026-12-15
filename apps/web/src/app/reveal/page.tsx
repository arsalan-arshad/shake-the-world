import { getDb } from "@/lib/db";
import { rounds } from "@stw/db";
import { desc, inArray } from "drizzle-orm";
import { RevealClient } from "./RevealClient";

export const dynamic = "force-dynamic";

export default async function RevealPage() {
  const db = getDb();
  const [latest] = await db
    .select({ id: rounds.id })
    .from(rounds)
    .where(inArray(rounds.status, ["reveal", "aftershocks", "settled"]))
    .orderBy(desc(rounds.scheduledAt))
    .limit(1);

  return <RevealClient initialRoundId={latest?.id ?? null} />;
}
