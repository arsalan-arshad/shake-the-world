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
 * Exact test vectors live in docs/magnitude-formula.md (context pack).
 */
export function computeMagnitude(input: MagnitudeInput): number {
  const { pEff, impact, bonus } = MagnitudeInputSchema.parse(input);
  const { min, max, base, participantsCoef, impactCoef } = CONFIG.magnitude;
  const logPart = pEff > 0 ? Math.log10(pEff) : 0;
  const raw = base + participantsCoef * logPart + impactCoef * impact + bonus;
  return Math.min(max, Math.max(min, Number(raw.toFixed(2))));
}
