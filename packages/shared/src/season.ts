import { z } from "zod";

export const TeamSchema = z.enum(["hero", "villain"]);
export type Team = z.infer<typeof TeamSchema>;

export const SeasonJoinSchema = z.object({
  team: TeamSchema,
});

export type SeasonJoinInput = z.infer<typeof SeasonJoinSchema>;

export const FameReasonSchema = z.enum([
  "vote",
  "proof",
  "mc_bonus",
  "heist_win",
  "raid_act",
  "raid_win",
  "real_world_raid_win",
  "admin_adjust",
  "revive",
  "friend_revive",
]);

export type FameReason = z.infer<typeof FameReasonSchema>;

export const RaidActKindSchema = z.enum(["attack", "defend", "boost"]);
export type RaidActKind = z.infer<typeof RaidActKindSchema>;

export const RaidActSchema = z.object({
  kind: RaidActKindSchema,
});

export type RaidActInput = z.infer<typeof RaidActSchema>;

/** Villains attack; Heroes defend or boost. */
export function raidActAllowedForTeam(
  team: Team,
  kind: RaidActKind,
): boolean {
  if (team === "villain") return kind === "attack";
  return kind === "defend" || kind === "boost";
}
