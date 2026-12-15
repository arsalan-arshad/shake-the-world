"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import {
  CONFIG,
  CreateTargetSchema,
  SnapshotPhaseSchema,
  cooldownUntilFrom,
} from "@stw/shared";
import {
  auditLog,
  featureFlags,
  followerSnapshots,
  raidRounds,
  realWorldTargets,
} from "@stw/db";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";

async function requireAdmin() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "admin" && role !== "moderator")) {
    throw new Error("Unauthorized");
  }
  return session.user;
}

export async function createTarget(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const parsed = CreateTargetSchema.safeParse({
    handle: String(formData.get("handle") ?? "").trim().replace(/^@/, ""),
    platform: String(formData.get("platform") ?? "instagram"),
    displayName: String(formData.get("display_name") ?? "").trim(),
    publicUrl: String(formData.get("public_url") ?? "").trim(),
    kind: String(formData.get("kind") ?? "celeb"),
    deltaTarget: Number(formData.get("delta_target") || CONFIG.realWorld.defaultDeltaTarget),
  });
  if (!parsed.success) {
    throw new Error("Invalid target fields (need handle, display name, public URL).");
  }

  const db = getDb();
  const approveNow = formData.get("approve_now") === "on";
  const [row] = await db
    .insert(realWorldTargets)
    .values({
      handle: parsed.data.handle,
      platform: parsed.data.platform,
      displayName: parsed.data.displayName,
      publicUrl: parsed.data.publicUrl,
      kind: parsed.data.kind,
      deltaTarget: parsed.data.deltaTarget ?? CONFIG.realWorld.defaultDeltaTarget,
      approved: approveNow,
      approvedBy: approveNow ? user.id : null,
      status: "active",
    })
    .returning();

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: approveNow ? "real_world_target.approve" : "real_world_target.create",
    targetType: "real_world_target",
    targetId: row!.id,
  });

  revalidatePath("/admin/targets");
}

export async function approveTarget(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");
  const db = getDb();
  await db
    .update(realWorldTargets)
    .set({
      approved: true,
      approvedBy: user.id,
      status: "active",
    })
    .where(eq(realWorldTargets.id, id));
  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "real_world_target.approve",
    targetType: "real_world_target",
    targetId: id,
  });
  revalidatePath("/admin/targets");
}

export async function takedownTarget(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");
  const db = getDb();
  await db
    .update(realWorldTargets)
    .set({ status: "takedown", approved: false })
    .where(eq(realWorldTargets.id, id));
  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "real_world_target.takedown",
    targetType: "real_world_target",
    targetId: id,
  });
  revalidatePath("/admin/targets");
}

export async function setCounterTarget(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const counterId = String(formData.get("counter_target_id") ?? "").trim();
  if (!id) throw new Error("Missing id");
  const db = getDb();
  await db
    .update(realWorldTargets)
    .set({ counterTargetId: counterId || null })
    .where(eq(realWorldTargets.id, id));
  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "real_world_target.counter_pair",
    targetType: "real_world_target",
    targetId: id,
    meta: JSON.stringify({ counterTargetId: counterId || null }),
  });
  revalidatePath("/admin/targets");
}

export async function recordSnapshot(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const targetId = String(formData.get("target_id") ?? "");
  const raidRoundId = String(formData.get("raid_round_id") ?? "").trim() || null;
  const phaseParse = SnapshotPhaseSchema.safeParse(
    String(formData.get("phase") ?? "baseline"),
  );
  const count = Number(formData.get("count"));
  if (!targetId || !phaseParse.success || !Number.isFinite(count) || count < 0) {
    throw new Error("Invalid snapshot");
  }

  const db = getDb();
  await db.insert(followerSnapshots).values({
    targetId,
    raidRoundId,
    phase: phaseParse.data,
    count: Math.floor(count),
    recordedBy: user.id,
  });

  if (raidRoundId) {
    const patch: Record<string, number> = {};
    if (phaseParse.data === "baseline") patch.baselineCount = Math.floor(count);
    if (phaseParse.data === "t60") patch.resultCount60 = Math.floor(count);
    if (phaseParse.data === "t120") patch.resultCount120 = Math.floor(count);
    await db
      .update(raidRounds)
      .set(patch)
      .where(eq(raidRounds.id, raidRoundId));
  }

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "follower_snapshot.record",
    targetType: "real_world_target",
    targetId,
    meta: JSON.stringify({
      phase: phaseParse.data,
      count: Math.floor(count),
      raidRoundId,
    }),
  });
  revalidatePath("/admin/targets");
}

export async function setTrendTier(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const raidRoundId = String(formData.get("raid_round_id") ?? "");
  const tier = Number(formData.get("trend_tier"));
  if (!raidRoundId || ![0, 0.33, 0.66, 1].includes(tier)) {
    throw new Error("Invalid trend tier");
  }
  const db = getDb();
  await db
    .update(raidRounds)
    .set({ trendTier: tier })
    .where(eq(raidRounds.id, raidRoundId));
  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "raid_round.trend_tier",
    targetType: "raid_round",
    targetId: raidRoundId,
    meta: JSON.stringify({ trendTier: tier }),
  });
  revalidatePath("/admin/targets");
}

export async function startCooldown(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");
  const db = getDb();
  await db
    .update(realWorldTargets)
    .set({ cooldownUntil: cooldownUntilFrom() })
    .where(eq(realWorldTargets.id, id));
  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "real_world_target.cooldown",
    targetType: "real_world_target",
    targetId: id,
  });
  revalidatePath("/admin/targets");
}

export async function toggleRealWorldFlag(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const enabled = formData.get("enabled") === "on";
  const db = getDb();
  await db
    .insert(featureFlags)
    .values({
      key: "raids.real_world",
      enabled,
      description: "Real-world unfollow raids",
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: featureFlags.key,
      set: { enabled, updatedAt: new Date() },
    });
  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: enabled
      ? "feature_flag.enable"
      : "feature_flag.disable",
    targetType: "feature_flag",
    targetId: "raids.real_world",
  });
  revalidatePath("/admin/targets");
  revalidatePath("/admin");
}
