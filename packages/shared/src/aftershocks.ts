import { z } from "zod";
import { CONFIG } from "./config.js";

export const AftershockCompleteSchema = z.object({
  kind: z.enum(["honour", "link"]).default("honour"),
  linkUrl: z.string().url().optional(),
});

export type AftershockCompleteInput = z.infer<typeof AftershockCompleteSchema>;

/** Per-slot cap so four slots cannot exceed aftershockMaxBonus alone. */
export function aftershockSlotBonusCap(): number {
  return CONFIG.magnitude.aftershockMaxBonus / CONFIG.aftershocks.maxSlots;
}

/**
 * Trust-weighted contribution for one completion, clamped to the slot cap.
 * honour weighs less than link (mirrors main proof trust posture).
 */
export function aftershockCompletionWeight(kind: "honour" | "link"): number {
  return kind === "link" ? 0.75 : 0.5;
}

export function aftershockBonusFromCompletions(
  weightedCompletions: number,
): number {
  const raw =
    weightedCompletions * CONFIG.magnitude.aftershockBonusPerCompletion;
  return Number(Math.min(aftershockSlotBonusCap(), raw).toFixed(4));
}

/** Parent magnitude rise from all slot bonuses, capped at aftershockMaxBonus. */
export function clampAftershockParentBonus(sumSlotBonuses: number): number {
  return Number(
    Math.min(
      CONFIG.magnitude.aftershockMaxBonus,
      Math.max(0, sumSlotBonuses),
    ).toFixed(4),
  );
}

export function applyAftershockMagnitude(
  baseMagnitude: number,
  parentBonus: number,
): number {
  const { min, max } = CONFIG.magnitude;
  const next = baseMagnitude + clampAftershockParentBonus(parentBonus);
  return Number(Math.min(max, Math.max(min, next)).toFixed(2));
}
