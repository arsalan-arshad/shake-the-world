import { CONFIG } from "./config.js";

/** ISO week key YYYY-Www (UTC). */
export function isoWeekKey(date: Date = new Date()): string {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  // Thursday in current week decides the year
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/** Max HP for a boss given 1-based week index within the season. */
export function bossMaxHp(weekIndex: number): number {
  const idx = Math.max(1, Math.floor(weekIndex));
  return (
    CONFIG.boss.baseHp + CONFIG.boss.hpPerWeek * (idx - 1)
  );
}

/**
 * Damage dealt by a shake to The Algorithm.
 * Frozen vectors live in BOSS_DAMAGE_TEST_VECTORS.
 */
export function bossDamageFromShake(input: {
  magnitude: number;
  impact: number;
}): number {
  const m = Math.max(0, input.magnitude);
  const impact = Math.min(1, Math.max(0, input.impact));
  const factor =
    CONFIG.boss.minDamageFactor +
    (1 - CONFIG.boss.minDamageFactor) * impact;
  return Math.floor(m * CONFIG.boss.damagePerMagnitude * factor);
}

export function didReachTrend(impact: number): boolean {
  return impact >= CONFIG.boss.trendImpactGate;
}

export const BOSS_DAMAGE_TEST_VECTORS = [
  {
    name: "M3 no trend",
    input: { magnitude: 3, impact: 0 },
    expected: Math.floor(3 * 50 * 0.15), // 22
  },
  {
    name: "M5 mid impact",
    input: { magnitude: 5, impact: 0.5 },
    expected: Math.floor(5 * 50 * (0.15 + 0.85 * 0.5)), // 143
  },
  {
    name: "M8 full trend",
    input: { magnitude: 8, impact: 1 },
    expected: Math.floor(8 * 50 * 1), // 400
  },
] as const;

export type PlanetSkin = (typeof CONFIG.dares.skins)[number] | "default";

export function isPlanetSkin(value: string): value is PlanetSkin {
  return (
    value === "default" ||
    (CONFIG.dares.skins as readonly string[]).includes(value)
  );
}
