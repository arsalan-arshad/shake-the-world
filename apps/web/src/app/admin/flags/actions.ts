"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { auditLog, featureFlags } from "@stw/db";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "admin") {
    throw new Error("Unauthorized");
  }
  return session.user;
}

/** Toggle any known feature flag from the admin home. */
export async function toggleFeatureFlag(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const key = String(formData.get("key") ?? "").trim();
  if (!key) throw new Error("Missing key");
  const enabled = formData.get("enabled") === "on";

  const db = getDb();
  const [existing] = await db
    .select()
    .from(featureFlags)
    .where(eq(featureFlags.key, key))
    .limit(1);

  if (existing) {
    await db
      .update(featureFlags)
      .set({ enabled, updatedAt: new Date() })
      .where(eq(featureFlags.key, key));
  } else {
    await db.insert(featureFlags).values({
      key,
      enabled,
      description: key,
      updatedAt: new Date(),
    });
  }

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: enabled ? "feature_flag.enable" : "feature_flag.disable",
    targetType: "feature_flag",
    targetId: key,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/targets");
}
