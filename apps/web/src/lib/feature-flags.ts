import { eq } from "drizzle-orm";
import { featureFlags } from "@stw/db";
import { getDb } from "@/lib/db";

export async function isFeatureEnabled(key: string, fallback = true) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(featureFlags)
    .where(eq(featureFlags.key, key))
    .limit(1);
  if (!row) return fallback;
  return row.enabled;
}
