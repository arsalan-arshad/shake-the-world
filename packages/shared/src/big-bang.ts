import { z } from "zod";
import { CONFIG } from "./config.js";

export const RelicSlugSchema = z.enum(CONFIG.relics.catalog);
export type RelicSlug = z.infer<typeof RelicSlugSchema>;

export const RelicSelectSchema = z.object({
  slug: RelicSlugSchema,
});
export type RelicSelectInput = z.infer<typeof RelicSelectSchema>;

/**
 * Stress bonus B for Mega Shake.
 * B = min(cap, unreleasedEnergy + overtimeAttempts * 0.25)
 */
export function computeStressBonus(input: {
  /** Mean magnitude of earlier season shakes (or 0). */
  meanSeasonMagnitude?: number;
  overtimeAttempts: number;
}): number {
  const mean = Math.max(0, input.meanSeasonMagnitude ?? 0);
  const unreleased = Math.min(
    CONFIG.mega.chartFullStress,
    mean * CONFIG.mega.unreleasedEnergyScale,
  );
  const overtime = Math.max(0, Math.floor(input.overtimeAttempts)) *
    CONFIG.mega.overtimeBonusStep;
  return Math.min(CONFIG.mega.bonusCap, unreleased + overtime);
}

export function isBigBangMagnitude(magnitude: number): boolean {
  return magnitude >= CONFIG.mega.bigBangThreshold;
}

/** Orbs carried into the next season (floor). */
export function carryOrbs(balance: number): number {
  if (balance <= 0) return 0;
  return Math.floor(balance * CONFIG.seasons.orbCarryFraction);
}

export type RolloverPlan = {
  archivedSeasonNumber: number;
  nextSeasonNumber: number;
  nextSeasonName: string;
  planetSeed: string;
  bigBang: boolean;
};

/** Pure plan for a season rollover — used by worker + tests. */
export function planSeasonRollover(input: {
  seasonNumber: number;
  magnitude: number;
  now?: Date;
}): RolloverPlan {
  const now = input.now ?? new Date();
  const bigBang = isBigBangMagnitude(input.magnitude);
  const next = input.seasonNumber + 1;
  const planetSeed = `s${next}-${now.toISOString().slice(0, 10)}-${Math.floor(input.magnitude * 100)}`;
  return {
    archivedSeasonNumber: input.seasonNumber,
    nextSeasonNumber: next,
    nextSeasonName: `Season ${next}`,
    planetSeed,
    bigBang,
  };
}

/** Deterministic cinematic keyframes (0..1 progress). */
export function bigBangTimeline(progress: number): {
  phase: "crack" | "shatter" | "flash" | "shockwave" | "fade" | "new_planet" | "survives";
  shardBurst: number;
  flash: number;
} {
  const p = Math.min(1, Math.max(0, progress));
  if (p < 0.15) return { phase: "crack", shardBurst: 0, flash: 0 };
  if (p < 0.45) return { phase: "shatter", shardBurst: (p - 0.15) / 0.3, flash: 0 };
  if (p < 0.55) return { phase: "flash", shardBurst: 1, flash: (p - 0.45) / 0.1 };
  if (p < 0.75) return { phase: "shockwave", shardBurst: 1, flash: 1 - (p - 0.55) / 0.2 };
  if (p < 0.9) return { phase: "fade", shardBurst: 1 - (p - 0.75) / 0.15, flash: 0 };
  return { phase: "new_planet", shardBurst: 0, flash: 0 };
}

export function survivesTimeline(progress: number): {
  phase: "crack" | "shatter" | "flash" | "shockwave" | "fade" | "new_planet" | "survives";
  shardBurst: number;
  flash: number;
} {
  const p = Math.min(1, Math.max(0, progress));
  if (p < 0.4) return { phase: "crack", shardBurst: 0, flash: p * 0.2 };
  if (p < 0.7) return { phase: "shockwave", shardBurst: 0.15, flash: 0.15 };
  return { phase: "survives", shardBurst: 0, flash: 0 };
}

export const STRESS_BONUS_TEST_VECTORS = [
  {
    name: "no history no overtime",
    input: { meanSeasonMagnitude: 0, overtimeAttempts: 0 },
    expected: 0,
  },
  {
    name: "one overtime",
    input: { meanSeasonMagnitude: 0, overtimeAttempts: 1 },
    expected: 0.25,
  },
  {
    name: "cap by overtime",
    input: { meanSeasonMagnitude: 0, overtimeAttempts: 20 },
    expected: 3.0,
  },
  {
    name: "mean magnitude contributes",
    input: { meanSeasonMagnitude: 10, overtimeAttempts: 0 },
    expected: 1.5, // min(1.5, 10*0.15)
  },
] as const;
