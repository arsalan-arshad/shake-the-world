import { z } from "zod";
import { CONFIG } from "./config.js";

export const MagnitudeInputSchema = z.object({
  /** Trust-weighted effective participants. */
  pEff: z.number().nonnegative(),
  /** Normalized real-world impact 0..1. */
  impact: z.number().min(0).max(1),
  /** Optional bonus (aftershocks, raids, etc.). */
  bonus: z.number().default(0),
});

export type MagnitudeInput = z.infer<typeof MagnitudeInputSchema>;

/**
 * M = clamp(0.5 + 0.8·log10(P_eff) + 2.7·I + B, 1.0, 9.9)
 *
 * Design anchors:
 * - ~1k effective people ≈ M3
 * - ~1M + strong real-world impact ≈ M8
 */
export function computeMagnitude(input: MagnitudeInput): number {
  const { pEff, impact, bonus } = MagnitudeInputSchema.parse(input);
  const { min, max, base, participantsCoef, impactCoef } = CONFIG.magnitude;
  const logPart = pEff > 0 ? Math.log10(pEff) : 0;
  const raw = base + participantsCoef * logPart + impactCoef * impact + bonus;
  return Math.min(max, Math.max(min, Number(raw.toFixed(2))));
}

/** Mercalli-ish display bands for FX (not scientific). */
export type QuakeIntensity =
  | "tremor"
  | "light"
  | "moderate"
  | "strong"
  | "major"
  | "great";

export function intensityFromMagnitude(m: number): QuakeIntensity {
  if (m < 3) return "tremor";
  if (m < 4.5) return "light";
  if (m < 6) return "moderate";
  if (m < 7.5) return "strong";
  if (m < 9) return "major";
  return "great";
}

export function quakeTitle(magnitude: number, cityName?: string | null): string {
  const m = magnitude.toFixed(1);
  if (cityName) return `M${m} — ${cityName}`;
  return `M${m} Shake`;
}

/** Payload for web / planet FX hooks (Phase 3 consumes; Phase 6 defines). */
export type QuakeFxPayload = {
  roundId: string;
  dayKey: string;
  magnitude: number;
  intensity: QuakeIntensity;
  title: string;
  epicenter: {
    cityId: string | null;
    lat?: number | null;
    lng?: number | null;
    name?: string | null;
  };
  pEff: number;
  impact: number;
  serverTime: number;
  /** Suggested camera/shake amplitude 0..1 for clients. */
  shakeAmp: number;
  /** Suggested duration ms. */
  durationMs: number;
};

export function shakeAmpFromMagnitude(m: number): number {
  return Math.min(1, Math.max(0.05, (m - 1) / 8.9));
}

export function durationMsFromMagnitude(m: number): number {
  return Math.round(1800 + shakeAmpFromMagnitude(m) * 4200);
}

export function buildQuakeFx(input: {
  roundId: string;
  dayKey: string;
  magnitude: number;
  title: string;
  epicenterCityId: string | null;
  pEff: number;
  impact: number;
  city?: { name?: string | null; lat?: number | null; lng?: number | null } | null;
  serverTime?: number;
}): QuakeFxPayload {
  const intensity = intensityFromMagnitude(input.magnitude);
  return {
    roundId: input.roundId,
    dayKey: input.dayKey,
    magnitude: input.magnitude,
    intensity,
    title: input.title,
    epicenter: {
      cityId: input.epicenterCityId,
      lat: input.city?.lat ?? null,
      lng: input.city?.lng ?? null,
      name: input.city?.name ?? null,
    },
    pEff: input.pEff,
    impact: input.impact,
    serverTime: input.serverTime ?? Date.now(),
    shakeAmp: shakeAmpFromMagnitude(input.magnitude),
    durationMs: durationMsFromMagnitude(input.magnitude),
  };
}

/** Frozen test vectors — keep in sync with docs/magnitude-formula.md */
export const MAGNITUDE_TEST_VECTORS: Array<{
  name: string;
  input: MagnitudeInput;
  expected: number;
}> = [
  { name: "empty", input: { pEff: 0, impact: 0, bonus: 0 }, expected: 1.0 },
  { name: "~1k people", input: { pEff: 1000, impact: 0, bonus: 0 }, expected: 2.9 },
  { name: "~10k", input: { pEff: 10_000, impact: 0, bonus: 0 }, expected: 3.7 },
  { name: "~1M + trend", input: { pEff: 1_000_000, impact: 1, bonus: 0 }, expected: 8.0 },
  { name: "cap", input: { pEff: 1e9, impact: 1, bonus: 2 }, expected: 9.9 },
];
