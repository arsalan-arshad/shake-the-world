import type { Redis } from "ioredis";
import { REDIS_PREFIX, type WorldSnapshot } from "@stw/shared";
import { readPresence } from "./presence.js";
import { readTapStats } from "./taps.js";

const ROUND_KEY = `${REDIS_PREFIX}:round:current`;

export async function setCurrentRound(
  redis: Redis,
  round: { id: string; status: string; dayKey: string },
) {
  await redis.hset(ROUND_KEY, {
    id: round.id,
    status: round.status,
    dayKey: round.dayKey,
  });
  await redis.expire(ROUND_KEY, 60 * 60 * 36);
}

export async function buildSnapshot(redis: Redis): Promise<WorldSnapshot> {
  const [presence, taps, round] = await Promise.all([
    readPresence(redis),
    readTapStats(redis),
    redis.hgetall(ROUND_KEY),
  ]);

  return {
    serverTime: Date.now(),
    presence: {
      online: presence.online,
      byCity: presence.byCity,
    },
    taps,
    round: {
      id: round.id || null,
      status: round.status || null,
      dayKey: round.dayKey || null,
    },
  };
}
