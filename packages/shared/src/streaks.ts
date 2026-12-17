import { CONFIG } from "./config.js";

export type MissionId = "daily_login" | "vote" | "proof" | "aftershock";

export type MissionDef = {
  id: MissionId;
  label: string;
  /** Orb ledger reason that marks the mission complete. */
  reason: MissionId;
  description: string;
  href: string;
};

/** Daily loop missions that earn orbs (GDD: missions + streaks). */
export const DAILY_MISSIONS: readonly MissionDef[] = [
  {
    id: "daily_login",
    label: "Check in",
    reason: "daily_login",
    description: "Open your orbs page and claim the daily login grant.",
    href: "/orbs",
  },
  {
    id: "vote",
    label: "Cast a vote",
    reason: "vote",
    description: "Pick today's winning task.",
    href: "/vote",
  },
  {
    id: "proof",
    label: "Shake + proof",
    reason: "proof",
    description: "Join Shake Hour and submit proof.",
    href: "/shake",
  },
  {
    id: "aftershock",
    label: "Aftershock",
    reason: "aftershock",
    description: "Complete an aftershock follow-up when slots open.",
    href: "/aftershocks",
  },
] as const;

/**
 * Consecutive UTC days ending at `todayKey` (inclusive) present in `loginDays`.
 * `loginDays` should be unique YYYY-MM-DD keys from daily_login ledger refs.
 */
export function computeLoginStreak(
  loginDays: Iterable<string>,
  todayKey: string,
): number {
  const set = new Set(loginDays);
  if (!set.has(todayKey) && !set.has(prevUtcDayKey(todayKey))) {
    return 0;
  }
  let cursor = set.has(todayKey) ? todayKey : prevUtcDayKey(todayKey);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = prevUtcDayKey(cursor);
  }
  return streak;
}

export function prevUtcDayKey(dayKey: string): string {
  const d = new Date(`${dayKey}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Next unpaid streak milestone reward for the current streak length, if any. */
export function streakMilestoneFor(
  streak: number,
): { days: number; reward: number } | null {
  const hit = CONFIG.orbs.streakMilestones
    .filter((m) => streak >= m.days)
    .sort((a, b) => b.days - a.days)[0];
  return hit ?? null;
}

export function missionProgress(input: {
  completedReasons: Iterable<string>;
}): Array<MissionDef & { done: boolean }> {
  const done = new Set(input.completedReasons);
  return DAILY_MISSIONS.map((m) => ({ ...m, done: done.has(m.reason) }));
}
