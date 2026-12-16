import { z } from "zod";
import { CONFIG } from "./config.js";

export const FriendStatusSchema = z.enum(["pending", "accepted", "declined"]);
export type FriendStatus = z.infer<typeof FriendStatusSchema>;

export const FriendRequestSchema = z.object({
  /** Target user id or handle. */
  to: z.string().trim().min(1).max(64),
});

export type FriendRequestInput = z.infer<typeof FriendRequestSchema>;

export const FriendRespondSchema = z.object({
  action: z.enum(["accept", "decline"]),
});

export type FriendRespondInput = z.infer<typeof FriendRespondSchema>;

export const InviteCreateSchema = z.object({
  uses: z.number().int().min(1).max(10).optional().default(3),
});

export type InviteCreateInput = z.infer<typeof InviteCreateSchema>;

export const InviteRedeemSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .transform((c) => c.toUpperCase()),
});

export type InviteRedeemInput = z.infer<typeof InviteRedeemSchema>;

export const ReviveFriendSchema = z.object({
  friendUserId: z.string().min(1),
});

export type ReviveFriendInput = z.infer<typeof ReviveFriendSchema>;

/** True when fame ≤ 0 or last activity older than inactiveHours. */
export function shouldGhost(opts: {
  fame: number;
  lastActiveAt: Date | null | undefined;
  now?: Date;
  inactiveHours?: number;
}): boolean {
  if (opts.fame <= CONFIG.fame.min) return true;
  if (!opts.lastActiveAt) return false;
  const hours = opts.inactiveHours ?? CONFIG.fadeAway.inactiveHours;
  const now = opts.now ?? new Date();
  const ms = hours * 60 * 60 * 1000;
  return now.getTime() - opts.lastActiveAt.getTime() >= ms;
}

