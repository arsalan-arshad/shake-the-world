import { z } from "zod";
import { CONFIG } from "./config.js";

export const RealWorldPlatformSchema = z.enum([
  "instagram",
  "tiktok",
  "x",
  "other",
]);
export type RealWorldPlatform = z.infer<typeof RealWorldPlatformSchema>;

export const RealWorldKindSchema = z.enum(["celeb", "brand"]);
export type RealWorldKind = z.infer<typeof RealWorldKindSchema>;

export const RealWorldTargetStatusSchema = z.enum([
  "active",
  "takedown",
  "retired",
]);
export type RealWorldTargetStatus = z.infer<typeof RealWorldTargetStatusSchema>;

export const SnapshotPhaseSchema = z.enum(["baseline", "t60", "t120"]);
export type SnapshotPhase = z.infer<typeof SnapshotPhaseSchema>;

export const NominateTargetSchema = z.object({
  targetId: z.string().uuid(),
});
export type NominateTargetInput = z.infer<typeof NominateTargetSchema>;

export const CreateTargetSchema = z.object({
  handle: z.string().min(1).max(64),
  platform: RealWorldPlatformSchema,
  displayName: z.string().min(1).max(120),
  publicUrl: z.string().url(),
  kind: RealWorldKindSchema,
  deltaTarget: z.number().int().positive().optional(),
  counterTargetId: z.string().uuid().nullable().optional(),
});
export type CreateTargetInput = z.infer<typeof CreateTargetSchema>;

export const SnapshotInputSchema = z.object({
  targetId: z.string().uuid(),
  count: z.number().int().nonnegative(),
  phase: SnapshotPhaseSchema,
  raidRoundId: z.string().uuid().optional(),
});
export type SnapshotInput = z.infer<typeof SnapshotInputSchema>;

export type TargetEligibility = {
  approved: boolean;
  status: RealWorldTargetStatus | string;
  cooldownUntil: Date | string | null;
};

/** Approved celeb/brand only; takedown/retired never appear; 14-day cooldown. */
export function isTargetEligible(
  target: TargetEligibility,
  now: Date = new Date(),
): boolean {
  if (!target.approved) return false;
  if (target.status !== "active") return false;
  if (target.cooldownUntil) {
    const until =
      target.cooldownUntil instanceof Date
        ? target.cooldownUntil
        : new Date(target.cooldownUntil);
    if (until.getTime() > now.getTime()) return false;
  }
  return true;
}

/** D = clamp(|delta| / deltaTarget, 0, 1). */
export function normalizeFollowerDelta(
  delta: number,
  deltaTarget: number = CONFIG.realWorld.defaultDeltaTarget,
): number {
  const target = Math.max(1, deltaTarget);
  return Math.min(1, Math.max(0, Math.abs(delta) / target));
}

/**
 * Raid impact I = 0.5·T + 0.3·D + 0.2·Q (all in 0..1).
 * T = trend tier, D = normalised follower delta, Q = proof quality.
 */
export function raidImpact(input: {
  trendTier: number;
  deltaNorm: number;
  proofQuality: number;
}): number {
  const w = CONFIG.realWorld.impactWeights;
  const T = clamp01(input.trendTier);
  const D = clamp01(input.deltaNorm);
  const Q = clamp01(input.proofQuality);
  return clamp01(w.trend * T + w.delta * D + w.quality * Q);
}

/**
 * Score sides from public follower counts.
 * Villains win on a drop of the primary target; Heroes win on a rise
 * of the counter target (or primary when unpaired).
 */
export function scoreRaidSides(input: {
  baseline: number;
  result: number;
  counterBaseline?: number | null;
  counterResult?: number | null;
  deltaTarget?: number;
}): {
  villainDelta: number;
  heroDelta: number;
  winnerTeam: "hero" | "villain" | null;
  dScore: number;
} {
  const deltaTarget = input.deltaTarget ?? CONFIG.realWorld.defaultDeltaTarget;
  const villainDelta = Math.max(0, input.baseline - input.result);
  const heroDelta =
    input.counterBaseline != null && input.counterResult != null
      ? Math.max(0, input.counterResult - input.counterBaseline)
      : Math.max(0, input.result - input.baseline);

  let winnerTeam: "hero" | "villain" | null = null;
  if (villainDelta === heroDelta) winnerTeam = null;
  else winnerTeam = villainDelta > heroDelta ? "villain" : "hero";

  const winningMove =
    winnerTeam === "villain"
      ? villainDelta
      : winnerTeam === "hero"
        ? heroDelta
        : 0;

  return {
    villainDelta,
    heroDelta,
    winnerTeam,
    dScore: normalizeFollowerDelta(winningMove, deltaTarget),
  };
}

export function cooldownUntilFrom(
  from: Date = new Date(),
  days: number = CONFIG.realWorld.cooldownDays,
): Date {
  return new Date(from.getTime() + days * 24 * 60 * 60_000);
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
