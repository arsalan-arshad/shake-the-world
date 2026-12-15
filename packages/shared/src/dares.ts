import { z } from "zod";
import { CONFIG } from "./config.js";

export const EquipItemSchema = z.object({
  itemId: z.string().uuid(),
  equipped: z.boolean(),
});
export type EquipItemInput = z.infer<typeof EquipItemSchema>;

/** Grant collectible once — returns false if already owned. */
export function shouldGrantDareReward(alreadyOwned: boolean): boolean {
  return !alreadyOwned;
}

export function skinEndsAt(
  from: Date = new Date(),
  hours: number = CONFIG.dares.skinDurationHours,
): Date {
  return new Date(from.getTime() + hours * 60 * 60_000);
}

export function dareInjectAllowed(
  lastInjectedAt: Date | null,
  now: Date = new Date(),
  cooldownDays: number = CONFIG.dares.injectCooldownDays,
): boolean {
  if (!lastInjectedAt) return true;
  const elapsed = now.getTime() - lastInjectedAt.getTime();
  return elapsed >= cooldownDays * 24 * 60 * 60_000;
}
