import { NextResponse } from "next/server";
import { CONFIG } from "@stw/shared";
import { getRedis } from "./redis";

export type RateBucket =
  | "write"
  | "vote"
  | "proof"
  | "nominate"
  | "delete"
  | "push"
  | "heist"
  | "raid"
  | "season"
  | "swing"
  | "spotlight"
  | "inventory"
  | "relic"
  | "report"
  | "invite"
  | "friend"
  | "proposal";

const LIMITS: Record<RateBucket, number> = {
  write: CONFIG.rateLimit.writeMax,
  vote: CONFIG.rateLimit.voteMax,
  proof: CONFIG.rateLimit.proofMax,
  nominate: CONFIG.rateLimit.nominateMax,
  delete: CONFIG.rateLimit.deleteMax,
  push: CONFIG.rateLimit.writeMax,
  heist: CONFIG.rateLimit.writeMax,
  raid: CONFIG.rateLimit.writeMax,
  season: CONFIG.rateLimit.writeMax,
  swing: CONFIG.rateLimit.writeMax,
  spotlight: CONFIG.rateLimit.writeMax,
  inventory: CONFIG.rateLimit.writeMax,
  relic: CONFIG.rateLimit.writeMax,
  report: CONFIG.rateLimit.reportMax,
  invite: CONFIG.rateLimit.inviteMax,
  friend: CONFIG.rateLimit.friendMax,
  proposal: CONFIG.rateLimit.proposalMax,
};

function clientKey(req: Request, userId?: string | null) {
  if (userId) return `u:${userId}`;
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || req.headers.get("x-real-ip") || "anon";
  return `ip:${ip}`;
}

/**
 * Fixed-window Redis rate limit. Returns a 429 Response when blocked,
 * or null when allowed. Noops (allows) if Redis is unavailable.
 */
export async function enforceRateLimit(
  req: Request,
  bucket: RateBucket,
  userId?: string | null,
): Promise<NextResponse | null> {
  const redis = getRedis();
  if (!redis) return null;

  const limit = LIMITS[bucket];
  const windowMs = CONFIG.rateLimit.windowMs;
  const key = `stw:rl:${bucket}:${clientKey(req, userId)}`;

  try {
    const n = await redis.incr(key);
    if (n === 1) await redis.pexpire(key, windowMs);
    if (n > limit) {
      return NextResponse.json(
        { error: "Rate limit", code: "rate_limit", bucket },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil(windowMs / 1000)) },
        },
      );
    }
  } catch (err) {
    console.warn("[rate-limit] redis error — allowing request", err);
  }
  return null;
}
