import { z } from "zod";
import { CONFIG } from "./config.js";

export const HeistTapSchema = z.object({
  /** ms from heist start */
  t: z.number().nonnegative(),
  /** normalized 0..1 playfield */
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const HeistSubmitSchema = z.object({
  seed: z.string().min(8).max(64),
  events: z.array(HeistTapSchema).max(200),
  /** Client-claimed duration; server clamps to config. */
  durationMs: z.number().int().positive().max(60_000).optional(),
});

export type HeistSubmit = z.infer<typeof HeistSubmitSchema>;

export type StarSpawn = {
  index: number;
  t: number;
  x: number;
  y: number;
};

/** Simple string hash → uint32 seed. */
export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number) {
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic star timeline for Star Catcher (server authority). */
export function generateStars(
  seed: string,
  opts?: { count?: number; durationMs?: number },
): StarSpawn[] {
  const count = opts?.count ?? CONFIG.heist.starCount;
  const durationMs = opts?.durationMs ?? CONFIG.heist.durationMs;
  const rand = mulberry32(hashSeed(seed));
  const stars: StarSpawn[] = [];
  for (let i = 0; i < count; i++) {
    const t = Math.round(800 + rand() * (durationMs - 1200));
    stars.push({
      index: i,
      t,
      x: 0.08 + rand() * 0.84,
      y: 0.12 + rand() * 0.76,
    });
  }
  stars.sort((a, b) => a.t - b.t);
  return stars;
}

function dist(ax: number, ay: number, bx: number, by: number) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Server-side replay of Star Catcher input log.
 * Each star can be caught at most once; taps outside the window don't count.
 */
export function replayStarCatcher(
  seed: string,
  events: Array<{ t: number; x: number; y: number }>,
): {
  score: number;
  catches: number;
  stars: StarSpawn[];
  caught: number[];
} {
  const stars = generateStars(seed);
  const caught: number[] = [];
  const usedTaps = new Set<number>();

  for (const star of stars) {
    let bestTap = -1;
    let bestDist = Infinity;
    for (let i = 0; i < events.length; i++) {
      if (usedTaps.has(i)) continue;
      const e = events[i]!;
      if (Math.abs(e.t - star.t) > CONFIG.heist.catchWindowMs) continue;
      const d = dist(e.x, e.y, star.x, star.y);
      if (d <= CONFIG.heist.catchRadius && d < bestDist) {
        bestDist = d;
        bestTap = i;
      }
    }
    if (bestTap >= 0) {
      usedTaps.add(bestTap);
      caught.push(star.index);
    }
  }

  return {
    score: caught.length,
    catches: caught.length,
    stars,
    caught,
  };
}

export function heistSucceeded(score: number): boolean {
  return score >= CONFIG.heist.winThreshold;
}
