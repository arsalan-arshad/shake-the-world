import { z } from "zod";
import { CONFIG } from "./config.js";

export const OrbReasonSchema = z.enum([
  "daily_login",
  "vote",
  "proof",
  "swing",
  "fan_wall",
  "heist_entry",
  "heist_win",
  "mc_bonus",
  "raid_act",
  "real_world_nominate",
  "season_rollover",
  "aftershock",
  "admin_adjust",
  "invite_creator",
  "invite_redeem",
  "self_revive",
  "streak_bonus",
]);

export type OrbReason = z.infer<typeof OrbReasonSchema>;

export const SwingInputSchema = z.object({
  optionId: z.string().uuid(),
  orbs: z
    .number()
    .int()
    .min(CONFIG.orbs.swingMin)
    .max(CONFIG.orbs.swingMax),
});

export type SwingInput = z.infer<typeof SwingInputSchema>;

export const FanWallInputSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1)
    .max(CONFIG.spotlight.fanWallMaxLen),
});

export type FanWallInput = z.infer<typeof FanWallInputSchema>;

/** Swing weight = √orbs spent (design). */
export function swingWeightFromOrbs(orbs: number): number {
  const n = Math.max(0, orbs);
  return Number(Math.sqrt(n).toFixed(4));
}
